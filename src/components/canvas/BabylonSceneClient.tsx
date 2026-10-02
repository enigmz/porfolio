"use client";

import dynamic from "next/dynamic";
import SceneLoader from "./SceneLoader";

const BabylonScene = dynamic(() => import("./BabylonScene"), {
  ssr: false,
  loading: () => <SceneLoader label="Babylon.js" />,
});

export default function BabylonSceneClient() {
  return <BabylonScene />;
}
