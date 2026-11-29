import { Schema } from "effect";
import { IdString } from "./id";

export const ResourceId = IdString.pipe(Schema.brand("ResourceId"));
export type ResourceId = typeof ResourceId.Type;

export const Resource = Schema.Struct({
  id: ResourceId,
  titleId: Schema.String,
  titleEn: Schema.String,
  descriptionId: Schema.String,
  descriptionEn: Schema.String,
  url: Schema.String,
  sortOrder: Schema.Int,
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
  deletedAt: Schema.NullOr(Schema.Date),
});
export type Resource = typeof Resource.Type;
