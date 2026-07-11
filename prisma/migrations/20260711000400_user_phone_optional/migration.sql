-- Email OTP accounts do not have to provide a mobile number.
ALTER TABLE "users" ALTER COLUMN "phone" DROP NOT NULL;
