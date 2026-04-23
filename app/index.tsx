import * as Location from "expo-location";
import React, { useCallback, useRef } from "react";
import { Alert, SafeAreaView, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";

const WEB_URL = "http://192.168.0.24:3000";

export default function App() {
  const webViewRef = useRef<WebView>(null);

  const sendLocationToWebView = useCallback((lat: number, lng: number) => {
    const payload = JSON.stringify({
      latitude: lat,
      longitude: lng,
    });

    const js = `
      (function() {
        try {
          var location = ${payload};
  
          if (window.__receiveNativeLocation) {
            window.__receiveNativeLocation(location);
          } else {
            window.__pendingNativeLocation = location;
          }
  
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'INJECT_ACK',
            payload: location
          }));
        } catch (e) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'INJECT_ERROR',
            message: String(e)
          }));
        }
      })();
      true;
    `;

    console.log("[RN] inject start:", payload);
    webViewRef.current?.injectJavaScript(js);
  }, []);

  const requestAndSendLocation = useCallback(async () => {
    try {
      console.log("[RN] requestAndSendLocation start");
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert("위치 권한 필요", "앱에서 위치 권한을 허용해줘.");
        console.log("[RN] requestAndSendLocation denied");
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = location.coords;
      console.log("[RN] requestAndSendLocation success");
      sendLocationToWebView(latitude, longitude);
    } catch (error) {
      console.error("RN location error:", error);
      console.log("[RN] requestAndSendLocation error");
      Alert.alert("위치 조회 실패", "현재 위치를 가져오지 못했어.");
    }
  }, [sendLocationToWebView]);

  const handleMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      console.log("[RN] onMessage raw:", event.nativeEvent.data);

      try {
        const message = JSON.parse(event.nativeEvent.data);
        console.log("[RN] onMessage parsed:", message);

        if (message.type === "WEB_READY") {
          console.log("[RN] onMessage WEB_READY");
          requestAndSendLocation();
          return;
        }

        if (message.type === "REQUEST_LOCATION") {
          console.log("[RN] onMessage REQUEST_LOCATION");
          requestAndSendLocation();
          return;
        }

        if (message.type === "INJECT_ACK") {
          console.log("[RN] inject ack:", message.payload);
          return;
        }

        if (message.type === "INJECT_ERROR") {
          console.log("[RN] inject error:", message.message);
          return;
        }
      } catch {
        console.log("[RN] onMessage JSON parse error");
      }
    },
    [requestAndSendLocation],
  );

  return (
    <SafeAreaView style={styles.container}>
      <WebView
        source={{ uri: WEB_URL }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        geolocationEnabled
        onMessage={handleMessage}
        webviewDebuggingEnabled
        ref={webViewRef}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
});
