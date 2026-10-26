"use client";

import { ruinsViewerSpec } from "@/demos/ruins/config";
import ModelScene from "./ModelScene";

export default function RuinsSite() {
  return <ModelScene spec={ruinsViewerSpec} />;
}
