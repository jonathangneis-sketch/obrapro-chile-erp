import * as Sentry from "@sentry/nextjs";
import { opcionesSentry } from "./src/lib/infrastructure/sentryConfig";

// Misma configuración que `src/instrumentation.ts` (un solo criterio, EST-05).
Sentry.init(opcionesSentry());
