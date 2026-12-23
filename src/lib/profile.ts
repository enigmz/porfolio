export const profile = {
  name: "Israel Visedo Pereira",
  role: "Senior Frontend & WebGL Engineer",
  location: "Madrid, Spain",
  photo: "/about/israel-visedo.jpg",
  photoAlt: "Portrait of Israel Visedo Pereira",
  email: "israelvisedo@gmail.com",
  github: "https://github.com/enigmz",
  githubLabel: "enigmz",
  linkedin: "https://www.linkedin.com/in/israel-visedo-pereira-07a21953",
  bio: "Senior frontend engineer with 10+ years building real-time 3D, digital humans and interactive graphics on the web. I work across Three.js, Babylon.js, PlayCanvas and WebGPU — from prototype to a shippable experience.",
} as const;

export const contactLinks = [
  {
    label: "Email",
    value: profile.email,
    href: `mailto:${profile.email}`,
  },
  {
    label: "LinkedIn",
    value: "israel-visedo-pereira",
    href: profile.linkedin,
  },
  {
    label: "GitHub",
    value: profile.githubLabel,
    href: profile.github,
  },
] as const;
