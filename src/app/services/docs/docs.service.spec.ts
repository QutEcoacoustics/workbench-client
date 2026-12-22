import { createServiceFactory, SpectatorService } from "@ngneat/spectator";
import { ConfigService } from "@services/config/config.service";
import { provideMockConfig } from "@services/config/provide-configMock";
import { DocsLinkKey, docsLinks, DocsService } from "./docs.service";

describe("DocsService", () => {
  let spec: SpectatorService<DocsService>;

  const createService = createServiceFactory({
    service: DocsService,
    providers: [provideMockConfig()],
  });

  function setDocsRoot(docsRoot: string): void {
    spyOnProperty(spec.inject(ConfigService), "endpoints").and.returnValue({
      docsRoot,
    } as any);
  }

  beforeEach(() => {
    spec = createService();
  });

  it("should be created", () => {
    expect(spec.service).toBeInstanceOf(DocsService);
  });

  it("should create a url from the docs root and slug", () => {
    expect(spec.service.url("mailingData")).toEqual(
      "https://docs.testing.com/mailing-data/",
    );
  });

  it("should keep the path of the docs root", () => {
    setDocsRoot("https://example.com/docs");
    expect(spec.service.url("mailingData")).toEqual(
      "https://example.com/docs/mailing-data/",
    );
  });

  (Object.keys(docsLinks) as DocsLinkKey[]).forEach((key) => {
    it(`should have a slug, title, and text for "${key}"`, () => {
      const details = spec.service.details(key);
      expect(details.slug).toBeTruthy();
      expect(details.slug).not.toMatch(/^\/|\/$/);
      expect(details.title).toBeTruthy();
      expect(details.text).toBeTruthy();
    });
  });
});
