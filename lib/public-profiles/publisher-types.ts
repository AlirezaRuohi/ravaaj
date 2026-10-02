export type PublicPublisherSummary = {
  displayName: string;
  image: string | null;
  profileHref: string | null;
  displayType: "person" | "organization";
  organizationType: string | null;
  plusBadge: boolean;
};
