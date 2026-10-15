package com.switchear.app;

import android.os.Bundle;
import android.webkit.WebSettings;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String EXTRA_OPENED_NOTIFICATION = "switchear_opened_notification";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        clearGroupedNotificationsIfOpened(getIntent());

        if ("com.switchear.dev".equals(getPackageName()) && getBridge() != null) {
            getBridge()
                .getWebView()
                .getSettings()
                .setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager notificationManager =
                getSystemService(NotificationManager.class);
            if (notificationManager != null) {
                notificationManager.createNotificationChannel(
                    new NotificationChannel(
                        "messages",
                        "Mensajes",
                        NotificationManager.IMPORTANCE_HIGH
                    )
                );
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    notificationManager.getNotificationChannel("messages")
                        .setDescription("Mensajes nuevos de tus conversaciones");
                }
            }
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        clearGroupedNotificationsIfOpened(intent);
    }

    private void clearGroupedNotificationsIfOpened(Intent intent) {
        if (intent != null && intent.getBooleanExtra(EXTRA_OPENED_NOTIFICATION, false)) {
            String conversationId = intent.getStringExtra("conversationId");
            if (conversationId == null || conversationId.isEmpty()) {
                GroupedMessagingService.clearNotifications(this);
            } else {
                GroupedMessagingService.clearConversationNotifications(this, conversationId);
            }
            intent.removeExtra(EXTRA_OPENED_NOTIFICATION);
        }
    }
}
