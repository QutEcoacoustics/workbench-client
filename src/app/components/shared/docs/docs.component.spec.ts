import { createHostFactory, SpectatorHost } from "@ngneat/spectator";
import { provideMockConfig } from "@services/config/provide-configMock";
import { IconsModule } from "@shared/icons/icons.module";
import { DocsComponent } from "./docs.component";

describe("DocsComponent", () => {
  let spec: SpectatorHost<DocsComponent>;

  const createHost = createHostFactory({
    component: DocsComponent,
    imports: [IconsModule],
    providers: [provideMockConfig()],
  });

  const anchor = () => spec.query<HTMLAnchorElement>("a");

  function setup(template = "<baw-docs link=\"mailingData\"></baw-docs>"): void {
    spec = createHost(template, { detectChanges: false });
  }

  it("should create", () => {
    setup();
    spec.detectChanges();
    expect(spec.component).toBeInstanceOf(DocsComponent);
  });

  it("should link to the docs article", () => {
    setup();
    spec.detectChanges();
    expect(anchor()).toHaveAttribute("href", "https://docs.testing.com/mailing-data/");
  });

  it("should open the docs in a new tab", () => {
    setup();
    spec.detectChanges();
    expect(anchor()).toHaveAttribute("target", "_blank");
    expect(anchor()).toHaveAttribute("rel", "help noopener");
  });

  it("should have the article title", () => {
    setup();
    spec.detectChanges();
    expect(anchor()).toHaveAttribute("title", "Mailing data");
  });

  it("should have a help icon", () => {
    setup();
    spec.detectChanges();
    expect(anchor()).toHaveIcon(["fas", "circle-question"]);
  });

  it("should use the default link text", () => {
    setup();
    spec.detectChanges();
    expect(anchor()).toContainText("Get help sending audio recordings by mail");
  });

  it("should use projected content as the link text", () => {
    setup("<baw-docs link=\"mailingData\">custom text</baw-docs>");
    spec.detectChanges();
    expect(anchor()).toContainText("custom text");
    expect(anchor()).not.toContainText("Get help sending audio recordings by mail");
  });

  it("should tell screen readers the link opens in a new tab", () => {
    setup();
    spec.detectChanges();
    expect(spec.query(".visually-hidden")).toHaveText("(opens in a new tab)");
  });
});
