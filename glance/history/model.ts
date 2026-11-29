import { z } from "zod";

export const modelFiles = ["Spec.tla", "Spec.cfg"] as const;
export const revisionIdPattern = /^v[1-9][0-9]*$/;

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const hashes = z.looseObject({ "Spec.tla": digest, "Spec.cfg": digest });

export const Revision = z.looseObject({
  id: z.string().regex(revisionIdPattern),
  addedAt: z.string().refine(value => Number.isFinite(Date.parse(value))),
  sha256: hashes,
  workspaceHead: z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/).nullable(),
});
export type Revision = z.infer<typeof Revision>;

export type Model = {
  spec: Buffer;
  config: Buffer;
  sha256: z.infer<typeof hashes>;
};
