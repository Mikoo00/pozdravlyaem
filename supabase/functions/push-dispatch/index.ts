import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const serviceKey = secretKeys.default;
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const payload = await request.json();
    if (typeof payload.notification_id !== "string") return Response.json({ error: "Invalid notification id" }, { status: 400 });
    const { data: config, error: configError } = await supabase.from("push_private_config")
      .select("vapid_public_key,vapid_private_key,vapid_subject,hook_secret").eq("singleton", true).single();
    if (configError || !config || request.headers.get("x-wwishes-secret") !== config.hook_secret) {
      return new Response("Unauthorized", { status: 401 });
    }
    const { data: notification, error: notificationError } = await supabase.from("notifications")
      .select("id,user_id,title,body,href").eq("id", payload.notification_id).maybeSingle();
    if (notificationError || !notification) return new Response("Notification not found", { status: 404 });
    const { data: subscriptions, error: subscriptionError } = await supabase.from("push_subscriptions")
      .select("id,endpoint,p256dh,auth").eq("user_id", notification.user_id);
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions?.length) return Response.json({ sent: 0, reason: "no_subscriptions" });

    webpush.setVapidDetails(config.vapid_subject, config.vapid_public_key, config.vapid_private_key);
    const message = JSON.stringify({
      title: notification.title,
      body: notification.body,
      url: notification.href,
      tag: notification.id,
      notificationId: notification.id
    });
    let sent = 0;
    const expired: string[] = [];
    await Promise.all(subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification({
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth }
        }, message, { TTL: 60 * 60 * 24 });
        sent += 1;
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) expired.push(subscription.id);
        else console.error("Push delivery failed", statusCode ?? "unknown");
      }
    }));
    if (expired.length) await supabase.from("push_subscriptions").delete().in("id", expired);
    return Response.json({ sent, expired: expired.length });
  } catch (error) {
    console.error("Push dispatch error", error);
    return Response.json({ error: "Push dispatch failed" }, { status: 500 });
  }
});
