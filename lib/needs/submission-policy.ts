export type NeedFinalSubmissionState = {
  step: number;
  finalStep: number;
  submitIntent: string | null | undefined;
  inFlight: boolean;
};

export function canStartNeedFinalSubmission(state: NeedFinalSubmissionState) {
  return state.step === state.finalStep
    && state.submitIntent === "final"
    && state.inFlight === false;
}
