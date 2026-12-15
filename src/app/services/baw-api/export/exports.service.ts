import { Injectable, inject } from "@angular/core";
import { stringTemplate } from "@helpers/stringTemplate/stringTemplate";
import { Export } from "@models/Export";
import { Observable } from "rxjs";
import {
  emptyParam,
  filterParam,
  id,
  IdOr,
  IdParamOptional,
  ImmutableApi,
  option,
} from "../api-common";
import { BawApiService, Filters } from "../baw-api.service";
import { Resolvers } from "../resolver-common";

const exportId: IdParamOptional<Export> = id;
const endpoint = stringTemplate`/exports/${exportId}${option}`;
const downloadEndpoint = stringTemplate`/exports/${exportId}/download`;

@Injectable()
export class ExportsService implements ImmutableApi<Export> {
  private readonly api = inject<BawApiService<Export>>(BawApiService);

  public list(): Observable<Export[]> {
    return this.api.list(Export, endpoint(emptyParam, emptyParam));
  }

  public filter(filters: Filters<Export>): Observable<Export[]> {
    return this.api.filter(Export, endpoint(emptyParam, filterParam), filters);
  }

  public show(model: IdOr<Export>): Observable<Export> {
    return this.api.show(Export, endpoint(model, emptyParam));
  }

  public create(model: Export): Observable<Export> {
    return this.api.create(
      Export,
      endpoint(emptyParam, emptyParam),
      (exportModel) => endpoint(exportModel, emptyParam),
      model,
    );
  }

  public destroy(model: IdOr<Export>): Observable<Export | void> {
    // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
    return this.api.destroy(endpoint(model, emptyParam));
  }

  public downloadUrl(model: IdOr<Export>): string {
    return this.api.getPath(downloadEndpoint(model));
  }
}

export const exportResolvers = new Resolvers<Export, []>(
  [ExportsService],
  "exportId",
).create("Export");
