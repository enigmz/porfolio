"use client";

import { avatarViewerSpec } from "@/demos/avatar/config";
import ModelScene from "./ModelScene";

export default function AvatarViewer() {
  return <ModelScene spec={avatarViewerSpec} />;
}
