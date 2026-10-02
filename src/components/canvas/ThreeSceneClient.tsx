"use client";

import dynamic from "next/dynamic";
import SceneLoader from "./SceneLoader";

const ThreeScene = dynamic(() => import("./ThreeScene"), {
  ssr: false,
  loading: () => <SceneLoader label="Three.js" />,
});

export default function ThreeSceneClient() {
  return <ThreeScene />;
}
