# Crossroads web monetization (V1.9.2)

Status: **not monetized**. Default preview build has no external ad requests; the Google H5 rewarded-ad bridge is disabled. Real ads earn no revenue until publisher and site approval, deployment on a suitable commercial host, and activation. GitHub Pages remains development-only.

## Activation checklist

1. Publisher creates an AdSense account and completes requested identity, tax and payment steps directly with Google (never commit account credentials): https://adsense.google.com/
2. Select a commercial hosting service and stable HTTPS origin, with permission for monetized games. Existing saves are tied to the old browser origin; export on GitHub Pages, import at the new domain. Keep the old development version available.
3. Add and verify the commercial domain in AdSense, including ads.txt as directed by account dashboard. Apply for H5 Games Ads access: https://developers.google.com/ad-placement/docs/signup . Approval is not guaranteed.
4. Review privacy, region-specific consent and applicable platform policies. Configure a Google-certified CMP where required; integrate its permitted-ad callback with `window.crossroadsStartGoogleAdsAfterConsent()`. Do not call it unconditionally. Update production privacy notice and relevant advertising disclosures before enabling.
5. In index.html set WEB_ADS enabled, the approved public publisher ID (ca-pub- plus 16 digits), exact approved HTTPS origin and testMode=true. Keep ad-test.html byte-identical. Do not embed account secrets or enable on github.io/native/QA. Validate with Google test ads only; these do not earn revenue.
6. Verify mobile reward display, audio/game pause/resume, no fill, dismissal, completion, duplicate callbacks, save persistence and consent denial. Get approval to change testMode=false only after approval and tests. Deploy only to approved commercial origin; do not click or generate impressions on own live ads.
7. Enable optional rewarded placement first. Existing banner remains reserved and forced ads QA-only; these need separate provider implementation and review before production.

## Reward rules
Only the immediately completed personal contract's net cash and collected seeds are doubled on provider-confirmed complete viewing. No simulated fallback when configured for Google; unavailable ads or cancellations retain normal earnings. Existing save keys and recovery unchanged.

## Official references
- https://developers.google.com/ad-placement/apis/adbreak
- https://developers.google.com/ad-placement/apis/adconfig
- https://developers.google.com/ad-placement/docs/example
- https://support.google.com/adsense/answer/13554116
- https://support.google.com/adsense/answer/16737
