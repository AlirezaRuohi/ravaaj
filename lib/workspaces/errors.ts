import { withApiErrors } from "@/lib/http/api-errors";
import { PublicRequestError } from "@/lib/http/public-request-error";

export class WorkspaceError extends PublicRequestError {
  constructor(code: string, message: string, httpStatus = 400) {
    super(message, code, httpStatus);
    this.name = "WorkspaceError";
  }
}

export const withWorkspaceErrors = withApiErrors;
