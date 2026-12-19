import { z } from "zod";
import { validateProductSubmission } from "@/lib/products/submission-validation";

const text = z.string();
const stringList = z.array(text);

// Validate before trimming/spreading input or passing it to the data layer.
// Drafts may omit the required publication fields; the route checks those
// after normalization when a product is submitted for review.
const productSubmissionObject = z.object({
  name: text,
  slug: text,
  draftSlug: text,
  kind: text,
  category: text,
  stage: text,
  tagline: text,
  shortDescription: text,
  description: text,
  tags: stringList,
  badges: z.array(z.object({ title: text, description: text.optional(), imageUrl: text.optional(), link: text.optional(), type: text.optional() })),
  relatedProducts: stringList,
  features: stringList,
  suitableFor: stringList,
  website: text,
  demoUrl: text,
  iconImageName: text,
  iconImageUrl: text,
  coverImageName: text,
  coverImageUrl: text,
  galleryNames: stringList,
  galleryUrls: stringList,
  videoUrl: text,
  videoFileUrl: text,
  documents: z.array(z.object({ name: text, url: text })),
  contactMethods: stringList,
  email: text,
  telegram: text,
  socialNetwork: text,
  socialUrl: text,
  phone: text,
  purchaseUrl: text,
  price: text,
  priceNote: text,
  platform: text,
  language: text,
  accessModel: text,
  launchAt: text,
  problem: text,
  solution: text,
  competitiveAdvantage: text,
  businessModel: text,
  targetMarkets: text,
  faq: z.union([text, z.array(z.object({ question: text, answer: text }))]),
  relatedLinks: text,
  notes: text,
  allowVotes: z.boolean(),
  allowDiscussions: z.boolean(),
  allowSupport: z.boolean(),
  publishMode: z.enum(["draft", "review", "scheduled"]),
  scheduledAt: text,
  needSlug: text,
  ownerWorkspaceId: text,
  acceptedTerms: z.boolean(),
  expectedUpdatedAt: z.string().datetime(),
  draftStartConfirmed: z.boolean(),
}).partial();

export const productSubmissionSchema = productSubmissionObject.superRefine((value, ctx) => {
  for (const issue of validateProductSubmission(value as Record<string, unknown>)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [issue.field],
      message: issue.message,
    });
  }
});
