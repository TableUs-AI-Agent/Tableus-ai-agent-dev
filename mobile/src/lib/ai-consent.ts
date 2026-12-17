import { Alert } from "react-native";

/**
 * Asks once, before anyone's wishes or tastes reach the AI (App Review guideline 5.1.2(i)).
 * Either answer lets the person carry on; a "no" only keeps their words away from Gemini.
 */
export function askAiConsent(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      "Let Pip read your wishes?",
      "To suggest restaurants, TableUs sends your wishes and saved tastes to Google Gemini. Your name and email aren't sent. If you say no, your group still sees your wishes, but Pip's picks won't use them. You can change this in the You tab.",
      [
        { text: "Don't Allow", style: "cancel", onPress: () => resolve(false) },
        { text: "Allow", onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}
