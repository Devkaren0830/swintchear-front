package com.switchear.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.Person;
import androidx.core.app.NotificationCompat;

import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;

public class GroupedMessagingService extends MessagingService {
    static final String CHANNEL_ID = "messages";
    private static final String GROUP_KEY = "switchear-messages";
    private static final String PREFERENCES = "switchear_grouped_notifications";
    private static final String EXTRA_OPENED_NOTIFICATION = "switchear_opened_notification";
    private static final int SUMMARY_ID = Integer.MAX_VALUE;

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        super.onMessageReceived(message);
        if (!"new_message".equals(message.getData().get("type"))) return;

        String conversationId = message.getData().getOrDefault("conversationId", "messages");
        String title = message.getData().getOrDefault("title", "Nuevo mensaje");
        String body = message.getData().getOrDefault("body", "Tienes un mensaje nuevo.");
        String workspace = message.getData().getOrDefault("workspace", "personal");
        postGroupedMessage(conversationId, title, body, workspace);
    }

    private void postGroupedMessage(
        String conversationId,
        String title,
        String body,
        String workspace
    ) {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        ensureChannel(manager);

        SharedPreferences preferences = getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        JSONObject conversations;
        JSONArray unreadMessages;
        try {
            conversations = new JSONObject(preferences.getString("conversations", "{}"));
            unreadMessages = new JSONArray(preferences.getString("unread_messages", "[]"));
        } catch (JSONException error) {
            conversations = new JSONObject();
            unreadMessages = new JSONArray();
        }

        long now = System.currentTimeMillis();
        JSONObject latestMessage = conversations.optJSONObject(conversationId);
        if (latestMessage == null) latestMessage = new JSONObject();
        int childId = latestMessage.optInt("notificationId", 0);
        Set<String> notificationIds = new HashSet<>(
            preferences.getStringSet("notification_ids", new HashSet<>())
        );
        if (childId <= 0 || childId == SUMMARY_ID) {
            childId = nextNotificationId(preferences, notificationIds);
        }

        try {
            latestMessage.put("title", title);
            latestMessage.put("body", body);
            latestMessage.put("time", now);
            latestMessage.put("notificationId", childId);
            latestMessage.put("workspace", workspace);
            conversations.put(conversationId, latestMessage);

            JSONObject unreadMessage = new JSONObject();
            unreadMessage.put("conversationId", conversationId);
            unreadMessage.put("title", title);
            unreadMessage.put("body", body);
            unreadMessage.put("workspace", workspace);
            unreadMessage.put("time", now);
            unreadMessages.put(unreadMessage);
        } catch (JSONException error) {
            return;
        }

        notificationIds.add(String.valueOf(childId));
        preferences.edit()
            .putString("conversations", conversations.toString())
            .putString("unread_messages", unreadMessages.toString())
            .putInt("notification_sequence", childId)
            .putLong("last_message_time", now)
            .putStringSet("notification_ids", notificationIds)
            .apply();

        showConversationNotification(
            this,
            manager,
            conversationId,
            latestMessage,
            unreadMessages,
            now
        );

        showSummary(this, manager, conversations, unreadMessages, conversationId, now);
    }

    private static void showConversationNotification(
        Context context,
        NotificationManager manager,
        String conversationId,
        JSONObject contact,
        JSONArray unreadMessages,
        long now
    ) {
        String title = contact.optString("title", "Contacto");
        String workspace = contact.optString("workspace", "personal");
        String notificationTitle = title + " · " + workspaceLabel(workspace);
        String latestBody = contact.optString("body", "Tienes un mensaje nuevo.");
        int notificationId = contact.optInt("notificationId", 0);
        if (notificationId <= 0 || notificationId == SUMMARY_ID) return;
        NotificationCompat.MessagingStyle conversationStyle =
            new NotificationCompat.MessagingStyle(
                new Person.Builder().setName(context.getString(R.string.app_name)).build()
            )
                .setConversationTitle(notificationTitle)
                .setGroupConversation(true);
        int conversationMessageCount = 0;
        for (int index = 0; index < unreadMessages.length(); index++) {
            JSONObject unreadMessage = unreadMessages.optJSONObject(index);
            if (unreadMessage == null
                || !conversationId.equals(unreadMessage.optString("conversationId"))) {
                continue;
            }
            conversationMessageCount++;
            Person sender = new Person.Builder()
                .setName(unreadMessage.optString("title", title))
                .build();
            conversationStyle.addMessage(
                unreadMessage.optString("body", "Tienes un mensaje nuevo."),
                unreadMessage.optLong("time", now),
                sender
            );
        }

        Notification notification = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_switchear)
            .setColor(Color.rgb(16, 185, 129))
            .setContentTitle(notificationTitle)
            .setContentText(latestBody)
            .setStyle(conversationStyle)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setGroup(GROUP_KEY)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_SUMMARY)
            .setContentIntent(createContentIntent(context, conversationId))
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setNumber(conversationMessageCount)
            .setWhen(contact.optLong("time", now))
            .build();
        manager.notify(notificationId, notification);
    }

    private static void showSummary(
        Context context,
        NotificationManager manager,
        JSONObject conversations,
        JSONArray unreadMessages,
        String targetConversationId,
        long now
    ) {
        int messageCount = unreadMessages.length();
        int contactCount = 0;
        StringBuilder expandedMessages = new StringBuilder();
        Iterator<String> conversationIds = conversations.keys();
        while (conversationIds.hasNext()) {
            String conversationId = conversationIds.next();
            JSONObject contact = conversations.optJSONObject(conversationId);
            if (contact == null) continue;

            boolean hasUnreadMessages = false;
            for (int index = 0; index < unreadMessages.length(); index++) {
                JSONObject unreadMessage = unreadMessages.optJSONObject(index);
                if (unreadMessage == null
                    || !conversationId.equals(unreadMessage.optString("conversationId"))) {
                    continue;
                }
                if (!hasUnreadMessages) {
                    if (expandedMessages.length() > 0) expandedMessages.append("\n\n");
                    expandedMessages
                        .append(workspaceLabel(contact.optString("workspace", "personal")))
                        .append(" · ")
                        .append(contact.optString("title", "Contacto"));
                    hasUnreadMessages = true;
                    contactCount++;
                }
                expandedMessages.append("\n  ")
                    .append(unreadMessage.optString("body", "Tienes un mensaje nuevo."));
            }
        }

        if (messageCount == 0 || contactCount == 0) {
            manager.cancel(SUMMARY_ID);
            return;
        }

        String summaryBody = messageCount + " mensajes nuevos de " + contactCount
            + (contactCount == 1 ? " contacto" : " contactos");
        Notification summary = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_switchear)
            .setColor(Color.rgb(16, 185, 129))
            .setContentTitle("Contactos")
            .setContentText(summaryBody)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(expandedMessages.toString()))
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setGroup(GROUP_KEY)
            .setGroupSummary(true)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_SUMMARY)
            .setContentIntent(createContentIntent(context, targetConversationId))
            .setAutoCancel(true)
            .setNumber(messageCount)
            .setWhen(now)
            .build();
        manager.notify(SUMMARY_ID, summary);
    }

    private static PendingIntent createContentIntent(Context context, String conversationId) {
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(context.getPackageName() + ".OPEN_MESSAGE_NOTIFICATION")
            .putExtra(EXTRA_OPENED_NOTIFICATION, true)
            .putExtra("conversationId", conversationId);
        return PendingIntent.getActivity(
            context,
            conversationNotificationId(conversationId),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void ensureChannel(NotificationManager manager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && manager.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Mensajes",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Mensajes nuevos de tus conversaciones");
            manager.createNotificationChannel(channel);
        }
    }

    private static String workspaceLabel(String workspace) {
        switch (workspace) {
            case "family":
                return "Familia";
            case "work":
                return "Trabajo";
            case "personal":
            default:
                return "Personal";
        }
    }

    private static int conversationNotificationId(String conversationId) {
        int id = conversationId.hashCode() & 0x7fffffff;
        return id == SUMMARY_ID ? id - 1 : Math.max(id, 1);
    }

    private static int nextNotificationId(
        SharedPreferences preferences,
        Set<String> activeNotificationIds
    ) {
        int candidate = preferences.getInt("notification_sequence", 0);
        do {
            candidate = candidate >= SUMMARY_ID - 1 ? 1 : candidate + 1;
        } while (candidate == SUMMARY_ID || activeNotificationIds.contains(String.valueOf(candidate)));
        return candidate;
    }

    static void clearNotifications(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;

        SharedPreferences preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        for (String rawId : preferences.getStringSet("notification_ids", new HashSet<>())) {
            try {
                manager.cancel(Integer.parseInt(rawId));
            } catch (NumberFormatException error) {
                android.util.Log.w("SwitchearNotifications", "ID de notificación agrupada no válido", error);
            }
        }
        manager.cancel(SUMMARY_ID);
        preferences.edit().clear().apply();
    }

    static void clearConversationNotifications(Context context, String conversationId) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null || conversationId == null || conversationId.isEmpty()) return;

        SharedPreferences preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        JSONObject conversations;
        JSONArray unreadMessages;
        try {
            conversations = new JSONObject(preferences.getString("conversations", "{}"));
            JSONArray storedMessages = new JSONArray(
                preferences.getString("unread_messages", "[]")
            );
            unreadMessages = new JSONArray();
            for (int index = 0; index < storedMessages.length(); index++) {
                JSONObject unreadMessage = storedMessages.optJSONObject(index);
                if (unreadMessage != null
                    && !conversationId.equals(unreadMessage.optString("conversationId"))) {
                    unreadMessages.put(unreadMessage);
                }
            }
        } catch (JSONException error) {
            android.util.Log.e("SwitchearNotifications", "No se pudieron actualizar los mensajes pendientes", error);
            return;
        }

        JSONObject openedConversation = conversations.optJSONObject(conversationId);
        if (openedConversation != null) {
            int notificationId = openedConversation.optInt("notificationId", 0);
            if (notificationId > 0 && notificationId != SUMMARY_ID) {
                manager.cancel(notificationId);
            }
        }
        conversations.remove(conversationId);

        Set<String> notificationIds = new HashSet<>(
            preferences.getStringSet("notification_ids", new HashSet<>())
        );
        if (openedConversation != null) {
            notificationIds.remove(
                String.valueOf(openedConversation.optInt("notificationId", 0))
            );
        }

        Iterator<String> conversationIds = conversations.keys();
        while (conversationIds.hasNext()) {
            String remainingConversationId = conversationIds.next();
            boolean hasUnreadMessages = false;
            for (int index = 0; index < unreadMessages.length(); index++) {
                JSONObject unreadMessage = unreadMessages.optJSONObject(index);
                if (unreadMessage != null
                    && remainingConversationId.equals(
                        unreadMessage.optString("conversationId")
                    )) {
                    hasUnreadMessages = true;
                    break;
                }
            }
            if (!hasUnreadMessages) {
                JSONObject staleConversation = conversations.optJSONObject(remainingConversationId);
                if (staleConversation != null) {
                    int notificationId = staleConversation.optInt("notificationId", 0);
                    if (notificationId > 0 && notificationId != SUMMARY_ID) {
                        manager.cancel(notificationId);
                        notificationIds.remove(String.valueOf(notificationId));
                    }
                }
                conversations.remove(remainingConversationId);
            }
        }

        if (unreadMessages.length() == 0) {
            for (String rawId : notificationIds) {
                try {
                    manager.cancel(Integer.parseInt(rawId));
                } catch (NumberFormatException error) {
                    android.util.Log.w(
                        "SwitchearNotifications",
                        "ID de notificación agrupada no válido",
                        error
                    );
                }
            }
            manager.cancel(SUMMARY_ID);
            preferences.edit()
                .remove("conversations")
                .remove("unread_messages")
                .remove("last_message_time")
                .remove("notification_ids")
                .apply();
            return;
        }

        preferences.edit()
            .putString("conversations", conversations.toString())
            .putString("unread_messages", unreadMessages.toString())
            .putStringSet("notification_ids", notificationIds)
            .apply();
        Iterator<String> remainingConversationIds = conversations.keys();
        while (remainingConversationIds.hasNext()) {
            String remainingConversationId = remainingConversationIds.next();
            JSONObject remainingContact = conversations.optJSONObject(remainingConversationId);
            if (remainingContact != null) {
                showConversationNotification(
                    context,
                    manager,
                    remainingConversationId,
                    remainingContact,
                    unreadMessages,
                    System.currentTimeMillis()
                );
            }
        }
        JSONObject latestMessage = unreadMessages.optJSONObject(unreadMessages.length() - 1);
        String targetConversationId = latestMessage == null
            ? ""
            : latestMessage.optString("conversationId");
        if (targetConversationId.isEmpty()) {
            Iterator<String> remainingIds = conversations.keys();
            if (remainingIds.hasNext()) targetConversationId = remainingIds.next();
        }
        if (targetConversationId.isEmpty()) {
            android.util.Log.e(
                "SwitchearNotifications",
                "Hay mensajes pendientes sin una conversación asociada"
            );
            manager.cancel(SUMMARY_ID);
            return;
        }
        showSummary(
            context,
            manager,
            conversations,
            unreadMessages,
            targetConversationId,
            System.currentTimeMillis()
        );
    }
}
