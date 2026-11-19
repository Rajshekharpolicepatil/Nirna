// Load .env (local Docker settings). .env.local (Neon) is intentionally NOT loaded here.
import 'dotenv/config'

// Tests create and delete records, so they must never run against Neon (the production branch).
process.env.NIRNA_DB_TARGET = 'local'

// Tests never send real email, whatever the env files say (tests that check emails capture them).
process.env.SMTP_USER = ''
process.env.SMTP_PASS = ''
process.env.EMAIL_NOTIFY_TO = ''
