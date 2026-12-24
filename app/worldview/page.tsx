import type { Metadata } from "next";
import Film from "../components/film/Film";

export const metadata: Metadata = {
  title: "All of us — Ashfaq",
  description:
    "All of us: my world view as a film of ninety seconds, drawn in code. A factory, a refusal, a revolt, and one long table. Not a ladder. A table.",
};

export default function WorldViewPage() {
  return <Film />;
}
