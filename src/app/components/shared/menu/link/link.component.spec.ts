import { ActivatedRouteSnapshot, Params } from "@angular/router";
import { StrongRouteDirective } from "@directives/strongRoute/strong-route.directive";
import { IconProp } from "@fortawesome/fontawesome-svg-core";
import {
  menuDocsLink,
  menuLink,
  MenuLink,
  MenuRoute,
  menuRoute,
} from "@interfaces/menusInterfaces";
import { StrongRoute } from "@interfaces/strongRoute";
import { NgbTooltip, NgbTooltipModule } from "@ng-bootstrap/ng-bootstrap";
import { createHostFactory, SpectatorHost } from "@ngneat/spectator";
import { ConfigService } from "@services/config/config.service";
import { provideMockConfig } from "@services/config/provide-configMock";
import { SharedActivatedRouteService } from "@services/shared-activated-route/shared-activated-route.service";
import { IconsModule } from "@shared/icons/icons.module";
import { MockDirective, MockProvider } from "ng-mocks";
import { of } from "rxjs";
import { StrongRouteActiveDirective } from "@directives/strongRoute/strong-route-active.directive";
import { MenuLinkComponent } from "./link.component";

describe("MenuLinkComponent", () => {
  let defaultRoute: MenuRoute;
  let defaultLink: MenuLink;
  let config: ConfigService;
  let spec: SpectatorHost<MenuLinkComponent>;
  let component: MenuLinkComponent;

  const createHost = createHostFactory({
    component: MenuLinkComponent,
    imports: [
      NgbTooltipModule,
      IconsModule,
      MockDirective(StrongRouteDirective),
      MockDirective(StrongRouteActiveDirective),
    ],
    providers: [provideMockConfig()],
  });

  function getWrapper() {
    return spec.query<HTMLSpanElement>("div");
  }

  function getLink() {
    return spec.query<HTMLAnchorElement>("a");
  }

  function getTooltip() {
    return spec.query(NgbTooltip);
  }

  function assertTooltip(text: string) {
    const tooltip = getTooltip();
    tooltip!.open();
    spec.detectChanges();
    expect(spec.query(".tooltip-inner")).toHaveText(text);
  }

  function setup(
    inputs: Partial<MenuLinkComponent> = {},
    routeParams: Params = {},
    queryParams: Params = {}
  ) {
    spec = createHost(
      `
      <baw-menu-link
        [link]="link"
        [tooltip]="tooltip"
      ></baw-menu-link>
    `,
      {
        detectChanges: true,
        hostProps: {
          link: defaultRoute,
          tooltip: "tooltip",
          ...inputs,
        },
        providers: [
          MockProvider(SharedActivatedRouteService, {
            snapshot: of({
              queryParams,
              params: routeParams,
            } as Partial<ActivatedRouteSnapshot> as ActivatedRouteSnapshot),
            queryParams: of(queryParams),
            params: of(routeParams),
          }),
        ],
      }
    );
    component = spec.component;
    config = spec.inject(ConfigService);
  }

  beforeEach(() => {
    defaultRoute = menuRoute({
      icon: ["fas", "home"],
      label: "home",
      route: StrongRoute.newRoot().add("home"),
      tooltip: () => "tooltip",
    });
    defaultLink = menuLink({
      icon: ["fas", "home"],
      label: "home",
      uri: () => "https://broken_link/",
      tooltip: () => "tooltip",
    });
  });

  it("should create", () => {
    setup();
    spec.detectChanges();
    expect(component).toBeInstanceOf(MenuLinkComponent);
  });

  [
    {
      label: "internal link",
      link: (data: Partial<MenuRoute>) =>
        menuRoute({ ...defaultRoute, ...data }),
    },
    {
      label: "external link",
      link: (data: Partial<MenuLink>) => menuLink({ ...defaultLink, ...data }),
    },
  ].forEach(({ label, link }) => {
    describe(label, () => {
      it("should have icon", () => {
        const icon: IconProp = ["fas", "ad"];
        setup({ link: link({ icon }) });
        spec.detectChanges();
        expect(spec.element).toHaveIcon(icon);
      });

      it("should have label", () => {
        setup({ link: link({ label: "custom label" }) });
        spec.detectChanges();
        // Expects label to be above disabled user tooltip
        expect(spec.query("#label")).toHaveText("custom label");
      });

      describe("tooltip", () => {
        it("should have tooltip", () => {
          setup({
            tooltip: "custom tooltip",
            link: link({ tooltip: () => "custom tooltip" }),
          });
          spec.detectChanges();
          assertTooltip("custom tooltip");
        });

        it("should not use link tooltip", () => {
          setup({
            tooltip: "custom tooltip",
            link: link({ tooltip: () => "wrong tooltip" }),
          });
          spec.detectChanges();
          assertTooltip("custom tooltip");
        });
      });

      describe("disabled", () => {
        function assertDisabled(isDisabled: boolean) {
          if (isDisabled) {
            expect(getLink()).toHaveClass("disabled");
          } else {
            expect(getLink()).not.toHaveClass("disabled");
          }
        }

        it("should set disabled class on wrapper", () => {
          setup({ link: link({ disabled: true }) });
          spec.detectChanges();
          expect(getWrapper()).toHaveClass("disabled");
        });

        it("should default as enabled if disabled is undefined", () => {
          setup({ link: link({ disabled: undefined }) });
          spec.detectChanges();
          assertDisabled(false);
        });

        it("should be enabled if disabled is false", () => {
          setup({ link: link({ disabled: false }) });
          spec.detectChanges();
          assertDisabled(false);
        });

        it("should be disabled if disabled is true", () => {
          setup({ link: link({ disabled: true }) });
          spec.detectChanges();
          assertDisabled(true);
        });

        it("should display disabled message in tooltip", () => {
          setup({
            tooltip: "custom tooltip",
            link: link({ disabled: "custom disabled message" }),
          });
          spec.detectChanges();
          assertTooltip("custom disabled message");
        });
      });

      describe("primary", () => {
        it("should set primary class when primaryBackground set to true", () => {
          setup({ link: link({ primaryBackground: true }) });
          spec.detectChanges();
          expect(getLink()).toHaveClass("primary");
        });

        it("should set primary class when primaryBackground set to false", () => {
          setup({ link: link({ primaryBackground: false }) });
          spec.detectChanges();
          expect(getLink()).not.toHaveClass("primary");
        });

        it("should not set primary class by default", () => {
          setup({ link: link({}) });
          spec.detectChanges();
          expect(getLink()).not.toHaveClass("primary");
        });
      });
    });
  });

  describe("internal link", () => {
    function assertActive(isActive: boolean) {
      if (isActive) {
        expect(getLink()).toHaveClass("active");
      } else {
        expect(getLink()).not.toHaveClass("active");
      }
    }

    it("should create router link", () => {
      const route = StrongRoute.newRoot().add("brokenlink");
      setup({ link: menuRoute({ ...defaultRoute, route }) });
      spec.detectChanges();
      // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
      expect(spec!.query(StrongRouteDirective).strongRoute).toEqual(route);
    });

    it("should set strong route active property", () => {
      const route = StrongRoute.newRoot().add("brokenlink");
      setup({ link: menuRoute({ ...defaultRoute, route }) });
      spec.detectChanges();
      expect(getLink()).toHaveStrongRouteActive("active");
    });

    it("should highlight link when highlight property set", () => {
      setup({ link: menuRoute({ ...defaultRoute, highlight: true }) });
      spec.detectChanges();
      assertActive(true);
    });
  });

  describe("external link", () => {
    it("should link to external website", () => {
      setup({
        link: menuLink({ ...defaultLink, uri: () => "https://broken_link/" }),
      });
      spec.detectChanges();
      expect(getLink()).toHaveAttribute({ href: "https://broken_link/" });
    });

    it("should link to same-domain website", () => {
      setup({ link: menuLink({ ...defaultLink, uri: () => "/brokenlink/" }) });
      spec.detectChanges();
      expect(getLink()).toHaveAttribute({
        href: config.endpoints.apiRoot + "/brokenlink/",
      });
    });

    it("should provide route parameters to uri", () => {
      setup(
        {
          link: menuLink({
            ...defaultLink,
            uri: (params) => `https://broken_link/${params?.id}`,
          }),
        },
        { id: 10 }
      );
      spec.detectChanges();
      expect(getLink()).toHaveAttribute({ href: "https://broken_link/10" });
    });

    it("should not open in a new tab", () => {
      setup({ link: menuLink({ ...defaultLink }) });
      spec.detectChanges();
      expect(getLink()).not.toHaveAttribute("target");
      expect(getLink()).not.toHaveAttribute("rel");
    });
  });

  describe("docs link", () => {
    function setupDocsLink(): void {
      setup({ link: menuDocsLink("mailingData", { ...defaultLink }) });
      spec.detectChanges();
    }

    it("should link to the docs website", () => {
      setupDocsLink();
      expect(getLink()).toHaveAttribute({
        href: "https://docs.testing.com/mailing-data/",
      });
    });

    it("should open in a new tab", () => {
      setupDocsLink();
      expect(getLink()).toHaveAttribute({
        target: "_blank",
        rel: "help noopener",
      });
    });

    it("should tell screen readers the link opens in a new tab", () => {
      setupDocsLink();
      expect(spec.query(".visually-hidden")).toHaveText("(opens in a new tab)");
    });
  });
});
