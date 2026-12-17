import { Redirect } from "expo-router";

/** The middle tab only opens the new-plan sheet; if reached by URL, go to Plans. */
export default function New() {
  return <Redirect href="/" />;
}
