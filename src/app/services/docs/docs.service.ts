import { Injectable, inject } from "@angular/core";
import { ConfigService } from "@services/config/config.service";

export interface DocsLink {
  /** Docs alias, see stable_links.yaml in the workbench repo */
  slug: string;
  /** Article title */
  title: string;
  /** Default link text */
  text: string;
}

/** Known docs articles */
export const docsLinks = {
  mailingData: {
    slug: "mailing-data",
    title: "Mailing data",
    text: "Get help sending audio recordings by mail",
  },
  // TODO: use a stable alias when one exists
  batchDownloadAudio: {
    slug: "downloads/run-downloader",
    title: "Audio downloader",
    text: "Get help running the batch download script",
  },
} as const satisfies Record<string, DocsLink>;

export type DocsLinkKey = keyof typeof docsLinks;

/** Creates docs links */
@Injectable({ providedIn: "root" })
export class DocsService {
  private readonly config = inject(ConfigService);

  /** Gets article title and text */
  public details(key: DocsLinkKey): DocsLink {
    return docsLinks[key];
  }

  /** Gets article url */
  public url(key: DocsLinkKey): string {
    return `${this.config.endpoints.docsRoot}/${docsLinks[key].slug}/`;
  }
}
