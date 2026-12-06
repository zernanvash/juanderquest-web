// Plan 128.3: Node.js server Sentry (see src/sentry.shared.ts).
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./sentry.shared";

Sentry.init(sentryOptions);
