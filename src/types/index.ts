export const providers = {
  turnstile: "Cloudflare Turnstile",
  cloudflare: "Cloudflare Challenge",
  recaptcha: "Google reCAPTCHA",
  hcaptcha: "hCaptcha",
  akamai: "Akamai",
  kasada: "Kasada",
  fastly: "Fastly",
  http: "HTTP challenge",
};
export type CaptchaType = keyof typeof providers;
export type EventType = "seen" | "clicked" | "success" | "failure";
export interface CaptchaEvent {
  id: string;
  site: string;
  captcha_type: CaptchaType;
  event_type: EventType;
  timestamp: number;
}
