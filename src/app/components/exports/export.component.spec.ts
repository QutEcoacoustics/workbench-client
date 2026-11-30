import { HttpTestingController } from "@angular/common/http/testing";
import { ApplicationRef, Component, input, output } from "@angular/core";
import { fakeAsync } from "@angular/core/testing";
import { Router } from "@angular/router";
import { provideMockBawApi } from "@baw-api/provide-baw-ApiMock";
import { AnnotationSearchFormComponent } from "@components/annotations/components/annotation-search-form/annotation-search-form.component";
import { AnnotationSearchParameters } from "@components/annotations/components/annotation-search-form/annotationSearchParameters";
import { exportMenuItems } from "@components/exports/exports.menus";
import { projectMenuItemActions } from "@components/projects/pages/details/details.component";
import { projectAnnotationsModal } from "@components/projects/projects.modals";
import { regionMenuItemActions } from "@components/regions/pages/details/details.component";
import { regionAnnotationsModal } from "@components/regions/regions.modals";
import {
  pointMenuItemActions,
  siteMenuItemActions,
} from "@components/sites/pages/details/details.component";
import { pointAnnotationsModal } from "@components/sites/points.modals";
import { siteAnnotationsModal } from "@components/sites/sites.modals";
import { PermissionLevel } from "@interfaces/apiInterfaces";
import { Project } from "@models/Project";
import { Region } from "@models/Region";
import { Site } from "@models/Site";
import { createRoutingFactory, SpectatorRouting } from "@ngneat/spectator";
import { FormlyModule } from "@ngx-formly/core";
import { formlyConfig } from "@shared/formly/custom-inputs.module";
import { generateBawApiError } from "@test/fakes/BawApiError";
import { generateProject } from "@test/fakes/Project";
import { generateRegion } from "@test/fakes/Region";
import { generateSite } from "@test/fakes/Site";
import { selectFromTypeahead } from "@test/helpers/html";
import { assertPageInfo } from "@test/helpers/pageRoute";
import { AnnotationExportComponent } from "./export.component";

// ng-mocks' MockComponent cannot mock the annotation search forms signal based
// view queries, so we use a minimal stub with the same public API.
@Component({ selector: "baw-annotation-search-form", template: "" })
class AnnotationSearchFormStubComponent {
  public readonly searchParameters =
    input.required<AnnotationSearchParameters>();
  public readonly showSortOptions = input<boolean>(true);
  public readonly searchParametersChange = output<AnnotationSearchParameters>();
}

describe("AnnotationExportComponent", () => {
  let spec: SpectatorRouting<AnnotationExportComponent>;
  let project: Project;
  let searchParameters: AnnotationSearchParameters;

  const createComponent = createRoutingFactory({
    component: AnnotationExportComponent,
    imports: [FormlyModule.forRoot(formlyConfig)],
    providers: [provideMockBawApi()],
    overrideComponents: [
      [
        AnnotationExportComponent,
        {
          remove: { imports: [AnnotationSearchFormComponent] },
          add: { imports: [AnnotationSearchFormStubComponent] },
        },
      ],
    ],
  });

  interface SetupOptions {
    failProject?: boolean;
    region?: Region;
    site?: Site;
  }

  function setup(
    projectData: Partial<ConstructorParameters<typeof Project>[0]> = {},
    { failProject = false, region, site }: SetupOptions = {},
  ): void {
    project = new Project(
      generateProject({
        accessLevel: PermissionLevel.reader,
        license: "CC-BY-4.0",
        ...projectData,
      }),
    );
    searchParameters = new AnnotationSearchParameters({
      routeProjectId: project.id,
      routeRegionId: region?.id,
      routeSiteId: site?.id,
    });

    const resolvers: Record<string, string> = {
      project: "resolver",
      searchParameters: "resolver",
    };
    const data: Record<string, unknown> = {
      project: failProject
        ? { error: generateBawApiError() }
        : { model: project },
      searchParameters: { model: searchParameters },
    };

    if (region) {
      resolvers["region"] = "resolver";
      data["region"] = { model: region };
    }

    if (site) {
      resolvers["site"] = "resolver";
      data["site"] = { model: site };
    }

    spec = createComponent({
      detectChanges: false,
      params: { projectId: project.id, regionId: region?.id, siteId: site?.id },
      data: { resolvers, ...data },
    });

    spec.detectChanges();
  }

  const searchForm = () => spec.query(AnnotationSearchFormStubComponent)!;
  const formatSelect = () =>
    spec.query<HTMLSelectElement>("#export-format-input")!;
  const camtrapSection = () =>
    spec.query<HTMLElement>("[aria-labelledby='camtrap-dp-heading']");
  const nameInput = () => spec.query<HTMLInputElement>("#export-name-input")!;
  const obfuscateLocationsInput = () =>
    spec.query<HTMLInputElement>("#obfuscate-locations-input")!;
  const contributorFieldsets = () =>
    spec.queryAll<HTMLFieldSetElement>("fieldset.contributor");
  const addContributorButton = () =>
    spec.query<HTMLButtonElement>(".add-contributor-button")!;
  const removeContributorButtons = () =>
    spec.queryAll<HTMLButtonElement>(".remove-contributor-button");
  const contributorInput = (index: number, field: string) =>
    spec.query<HTMLInputElement>(`#contributor-${index}-${field}-input`)!;
  const captureMethodInput = (value: string) =>
    spec.query<HTMLInputElement>(`#capture-method-${value}-input`)!;
  const samplingDesignSelect = () =>
    spec.query<HTMLSelectElement>("#sampling-design-input")!;
  const licenseInput = () =>
    spec.query<HTMLInputElement>("#emit-project-license-input")!;
  const timezoneField = () => spec.query<HTMLElement>("baw-timezone-input")!;
  const generateButton = () =>
    spec.query<HTMLButtonElement>("#generate-export-button")!;
  const announcement = () => spec.query<HTMLElement>("[aria-live='polite']")!;

  function selectFormat(value: "csv" | "camtrapDp"): void {
    spec.selectOption(formatSelect(), value);
    spec.detectChanges();
  }

  function form() {
    return spec.component.camtrapDpForm;
  }

  assertPageInfo(AnnotationExportComponent, "Export");

  describe("navigation", () => {
    const actionLists = [
      {
        level: "project",
        actions: projectMenuItemActions,
        downloadAnnotations: projectAnnotationsModal,
        exportMenuItem: exportMenuItems.project,
      },
      {
        level: "region",
        actions: regionMenuItemActions,
        downloadAnnotations: regionAnnotationsModal,
        exportMenuItem: exportMenuItems.region,
      },
      {
        level: "site",
        actions: siteMenuItemActions,
        downloadAnnotations: siteAnnotationsModal,
        exportMenuItem: exportMenuItems.site,
      },
      {
        level: "point",
        actions: pointMenuItemActions,
        downloadAnnotations: pointAnnotationsModal,
        exportMenuItem: exportMenuItems.siteAndRegion,
      },
    ];

    actionLists.forEach(
      ({ level, actions, downloadAnnotations, exportMenuItem }) => {
        it(`should list the ${level} export menu item directly below download annotations`, () => {
          const annotationsIndex = actions.indexOf(downloadAnnotations);

          const exportIndex = actions.indexOf(exportMenuItem);

          expect(annotationsIndex).not.toBe(-1);
          expect(exportIndex).toBe(annotationsIndex + 1);
        });
      },
    );

    [
      { menuItem: exportMenuItems.project, expected: "/projects/5/export" },
      {
        menuItem: exportMenuItems.region,
        expected: "/projects/5/regions/6/export",
      },
      {
        menuItem: exportMenuItems.site,
        expected: "/projects/5/sites/7/export",
      },
      {
        menuItem: exportMenuItems.siteAndRegion,
        expected: "/projects/5/regions/6/points/7/export",
      },
    ].forEach(({ menuItem, expected }) => {
      it(`should link an export menu item to ${expected}`, () => {
        const path = menuItem.route.format({
          projectId: 5,
          regionId: 6,
          siteId: 7,
        });

        expect(path).toBe(expected);
      });
    });
  });

  describe("filters", () => {
    it("should scope the annotation search form to the route project", () => {
      setup();

      const parameters = searchForm().searchParameters();

      expect(parameters).toBe(searchParameters);
      expect(parameters.routeProjectModel).toBe(project);
    });

    it("should not scope the filters to a region or site on the project route", () => {
      setup();

      const parameters = searchForm().searchParameters();

      expect(parameters.routeRegionModel).toBeUndefined();
      expect(parameters.routeSiteModel).toBeUndefined();
    });

    it("should scope the annotation search form to the route region", () => {
      const region = new Region(generateRegion());
      setup({}, { region });

      const parameters = searchForm().searchParameters();

      expect(parameters.routeProjectModel).toBe(project);
      expect(parameters.routeRegionModel).toBe(region);
    });

    it("should scope the annotation search form to the route site", () => {
      const site = new Site(generateSite({ regionId: undefined }));
      setup({}, { site });

      expect(searchForm().searchParameters().routeSiteModel).toBe(site);
    });

    it("should scope the annotation search form to the route point", () => {
      const region = new Region(generateRegion());
      const point = new Site(generateSite({ regionId: region.id }));
      setup({}, { region, site: point });

      const parameters = searchForm().searchParameters();

      expect(parameters.routeRegionModel).toBe(region);
      expect(parameters.routeSiteModel).toBe(point);
    });

    it("should hide the sort options in the annotation search form", () => {
      setup();

      expect(searchForm().showSortOptions()).toBeFalse();
    });

    it("should update the query parameters when the filters change", () => {
      setup();
      // createRoutingFactory already spies on the routers navigate method
      const navigateSpy = spec.inject(Router).navigate as jasmine.Spy;
      const newParameters = new AnnotationSearchParameters({
        routeProjectId: project.id,
        tags: "1,2",
      });

      searchForm().searchParametersChange.emit(newParameters);

      expect(navigateSpy).toHaveBeenCalledOnceWith([], {
        queryParams: newParameters.toQueryParams(),
      });
    });
  });

  describe("format", () => {
    it("should default to Camtrap DP and show its settings", () => {
      setup();

      expect(formatSelect().value).toBe("camtrapDp");
      expect(camtrapSection()).toExist();
    });

    it("should hide the Camtrap DP settings when CSV is selected", () => {
      setup();

      selectFormat("csv");

      expect(camtrapSection()).not.toExist();
    });

    it("should not let invalid Camtrap DP settings invalidate a CSV export", () => {
      setup();
      form().controls.name.setValue("");

      selectFormat("csv");

      expect(form().invalid).toBeFalse();
    });

    it("should preserve Camtrap DP values when switching back from CSV", () => {
      setup();
      spec.typeInElement("My export", nameInput());
      spec.click(captureMethodInput("continuous"));

      selectFormat("csv");
      selectFormat("camtrapDp");

      expect(nameInput().value).toBe("My export");
      expect(captureMethodInput("continuous").checked).toBeTrue();
      expect(form().enabled).toBeTrue();
    });
  });

  describe("name", () => {
    it("should prefill the name with the project name", () => {
      setup({ name: "Wet season" });

      expect(nameInput().value).toBe("Wet season");
    });

    it("should prefill the name with the project name on the region route", () => {
      setup(
        { name: "Wet season" },
        { region: new Region(generateRegion({ name: "Northern sites" })) },
      );

      expect(nameInput().value).toBe("Wet season");
    });

    it("should prefill the name with the project name on the point route", () => {
      const region = new Region(generateRegion());
      const point = new Site(
        generateSite({ name: "Creek bed", regionId: region.id }),
      );
      setup({ name: "Wet season" }, { region, site: point });

      expect(nameInput().value).toBe("Wet season");
    });

    it("should be invalid when the name is empty", () => {
      setup();

      spec.typeInElement("", nameInput());

      expect(form().controls.name.hasError("required")).toBeTrue();
    });

    it("should be invalid when the name is shorter than 2 characters", () => {
      setup();

      spec.typeInElement("a", nameInput());

      expect(form().controls.name.hasError("minlength")).toBeTrue();
    });

    it("should be invalid when the name is longer than 255 characters", () => {
      setup();

      form().controls.name.setValue("a".repeat(256));

      expect(form().controls.name.hasError("maxlength")).toBeTrue();
    });
  });

  describe("location obfuscation", () => {
    it("should render the obfuscation option as a switch", () => {
      setup({ accessLevel: PermissionLevel.owner });

      expect(obfuscateLocationsInput()).toHaveAttribute("role", "switch");
      expect(obfuscateLocationsInput()).toHaveAttribute(
        "aria-describedby",
        "obfuscate-locations-help",
      );
    });

    it("should not obfuscate locations by default for a project owner", () => {
      setup({ accessLevel: PermissionLevel.owner });

      expect(obfuscateLocationsInput().checked).toBeFalse();
      expect(obfuscateLocationsInput().disabled).toBeFalse();
      expect(form().controls.obfuscateLocations.value).toBeFalse();
    });

    it("should let a project owner obfuscate locations", () => {
      setup({ accessLevel: PermissionLevel.owner });

      spec.click(obfuscateLocationsInput());

      expect(form().controls.obfuscateLocations.value).toBeTrue();
    });

    [PermissionLevel.reader, PermissionLevel.writer].forEach((accessLevel) => {
      it(`should always obfuscate locations for a ${accessLevel}`, () => {
        setup({ accessLevel });

        expect(obfuscateLocationsInput().checked).toBeTrue();
        expect(obfuscateLocationsInput().disabled).toBeTrue();
        expect(spec.query("#obfuscate-locations-help")).toHaveText(
          "Only project owners can export locations without obfuscation.",
        );
      });
    });

    it("should keep locations obfuscated for a reader after switching formats", () => {
      setup({ accessLevel: PermissionLevel.reader });

      selectFormat("csv");
      selectFormat("camtrapDp");

      expect(obfuscateLocationsInput().checked).toBeTrue();
      expect(obfuscateLocationsInput().disabled).toBeTrue();
    });
  });

  describe("contributors", () => {
    it("should start with one contributor with the contributor role", () => {
      setup();

      expect(contributorFieldsets()).toHaveLength(1);
      expect(form().controls.contributors.at(0).controls.role.value).toBe(
        "contributor",
      );
    });

    it("should label each contributor group", () => {
      setup();

      spec.click(addContributorButton());

      expect(contributorFieldsets()[1].querySelector("legend")).toHaveText(
        "Contributor 2",
      );
      expect(removeContributorButtons()[1]).toHaveAttribute(
        "aria-label",
        "Remove contributor 2",
      );
    });

    it("should add a contributor and focus its name input", () => {
      setup();

      spec.click(addContributorButton());
      // afterNextRender hooks are run by the application tick
      spec.inject(ApplicationRef).tick();

      expect(contributorFieldsets()).toHaveLength(2);
      expect(document.activeElement).toBe(contributorInput(1, "name"));
      expect(announcement()).toHaveText("Contributor 2 added");
    });

    it("should remove a contributor and focus the previous name input", () => {
      setup();
      spec.click(addContributorButton());

      spec.click(removeContributorButtons()[1]);
      spec.inject(ApplicationRef).tick();

      expect(contributorFieldsets()).toHaveLength(1);
      expect(document.activeElement).toBe(contributorInput(0, "name"));
      expect(announcement()).toHaveText("Contributor 2 removed");
    });

    it("should not allow removing the last contributor", () => {
      setup();

      expect(removeContributorButtons()[0].disabled).toBeTrue();
    });

    it("should require a contributor name", () => {
      setup();

      spec.typeInElement("", contributorInput(0, "name"));
      spec.blur(contributorInput(0, "name"));

      expect(contributorInput(0, "name")).toHaveClass("is-invalid");
    });

    it("should not require the optional contributor fields", () => {
      setup();

      spec.typeInElement("Jane Smith", contributorInput(0, "name"));

      expect(form().controls.contributors.valid).toBeTrue();
    });

    it("should validate the contributor email", () => {
      setup();

      spec.typeInElement("not an email", contributorInput(0, "email"));
      spec.blur(contributorInput(0, "email"));

      expect(contributorInput(0, "email")).toHaveClass("is-invalid");
    });

    [
      "not a url",
      "ftp://example.com",
      "example.com",
      "http://example.com",
    ].forEach((value) => {
      it(`should reject the contributor website "${value}"`, () => {
        setup();

        spec.typeInElement(value, contributorInput(0, "path"));

        expect(
          form().controls.contributors.at(0).controls.path.hasError("pattern"),
        ).toBeTrue();
      });
    });

    it("should accept an https contributor website", () => {
      setup();

      spec.typeInElement(
        "https://example.com/jane",
        contributorInput(0, "path"),
      );

      expect(form().controls.contributors.at(0).controls.path.valid).toBeTrue();
    });
  });

  describe("capture method", () => {
    it("should be invalid when no capture method is selected", () => {
      setup();

      expect(
        form().controls.projectCaptureMethod.hasError("required"),
      ).toBeTrue();
    });

    it("should store the selected capture methods in option order", () => {
      setup();

      spec.click(captureMethodInput("recordingSchedule"));
      spec.click(captureMethodInput("activityDetection"));

      expect(form().controls.projectCaptureMethod.value).toEqual([
        "activityDetection",
        "recordingSchedule",
      ]);
    });

    it("should remove a capture method when it is unchecked", () => {
      setup();
      spec.click(captureMethodInput("continuous"));

      spec.click(captureMethodInput("continuous"));

      expect(form().controls.projectCaptureMethod.value).toEqual([]);
    });
  });

  describe("sampling design", () => {
    it("should default to simple random", () => {
      setup();

      expect(samplingDesignSelect().value).toBe("simpleRandom");
      expect(form().controls.projectSamplingDesign.value).toBe("simpleRandom");
    });
  });

  describe("timezone", () => {
    it("should not override the timezone by default", () => {
      setup();

      expect(spec.component["timezoneModel"].forcedTimezone).toBeNull();
    });

    it("should store the timezone identifier when a timezone is selected", fakeAsync(() => {
      setup();

      selectFromTypeahead(spec, timezoneField(), "Brisbane");

      expect(spec.component["timezoneModel"].forcedTimezone).toBe(
        "Australia/Brisbane",
      );
    }));
  });

  describe("project licence", () => {
    it("should not include the project licence by default", () => {
      setup();

      expect(form().controls.emitProjectLicense.value).toBeFalse();
      expect(licenseInput().checked).toBeFalse();
    });

    it("should describe the project licence", () => {
      setup({ license: "CC-BY-4.0" });

      expect(spec.query("#emit-project-license-help")).toHaveText(
        "The project licence is CC-BY-4.0.",
      );
    });

    it("should disable the project licence for a custom licence", () => {
      setup({ license: "a".repeat(33) });

      expect(licenseInput().disabled).toBeTrue();
    });

    it("should keep the custom licence disabled after switching formats", () => {
      setup({ license: "a".repeat(33) });

      selectFormat("csv");
      selectFormat("camtrapDp");

      expect(licenseInput().disabled).toBeTrue();
    });
  });

  describe("export generation", () => {
    it("should disable the generate button and explain why", () => {
      setup();

      expect(generateButton().disabled).toBeTrue();
      expect(generateButton()).toHaveAttribute(
        "aria-describedby",
        "export-unavailable-message",
      );
      expect(spec.query("#export-unavailable-message")).toHaveText(
        "Export generation is not available yet.",
      );
    });

    it("should not make any export or download requests", () => {
      setup();
      const httpMock = spec.inject(HttpTestingController);

      selectFormat("csv");
      selectFormat("camtrapDp");

      const requests = httpMock.match(
        (request) =>
          request.url.includes("/exports") ||
          request.url.includes("audio_events/download"),
      );
      expect(requests).toHaveLength(0);
    });
  });

  it("should not render the page when the project fails to resolve", () => {
    setup({}, { failProject: true });

    expect(spec.query("h1")).not.toExist();
  });
});
