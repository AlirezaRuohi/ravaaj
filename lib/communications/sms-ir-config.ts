export const SMS_IR_DEFAULT_TEMPLATE_ID = 115980;
export const SMS_IR_DEFAULT_LINE_NUMBER = 30001333001873;
export const SMS_IR_DEFAULT_CODE_PARAMETER = "CODE";

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value?.trim() || fallback);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function getSmsIrConfig() {
  return {
    apiKey: process.env.SMS_IR_API_KEY?.trim() || "",
    templateId: positiveInteger(
      process.env.SMS_IR_TEMPLATE_ID,
      SMS_IR_DEFAULT_TEMPLATE_ID,
    ),
    lineNumber: positiveInteger(
      process.env.SMS_IR_LINE_NUMBER,
      SMS_IR_DEFAULT_LINE_NUMBER,
    ),
    codeParameter:
      process.env.SMS_IR_CODE_PARAMETER?.trim() ||
      SMS_IR_DEFAULT_CODE_PARAMETER,
    healthcheckUrl:
      process.env.SMS_IR_HEALTHCHECK_URL?.trim() ||
      "https://api.sms.ir/v1/credit",
  };
}
