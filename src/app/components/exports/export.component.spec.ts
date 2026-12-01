import { HttpTestingController } from "@angular/common/http/testing";
import { ApplicationRef, Component, input, output } from "@angular/core";
import { fakeAsync } from "@angular/core/testing";
import { Router } from "@angular/router";
import { ShallowAudioEventsService } from "@baw-api/audio-event/audio-events.service";
import { Meta } from "@baw-api/baw-api.service";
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
import { AudioEvent } from "@models/AudioEvent";
import { Annotation } from "@models/data/Annotation";
import { Project } from "@models/Project";
import { Region } from "@models/Region";
import { Site } from "@models/Site";
import {
  createRoutingFactory,
  mockProvider,
  SpectatorRouting,
  SpyObject,
} from "@ngneat/spectator";
import { FormlyModule } from "@ngx-formly/core";
import { AnnotationService } from "@services/models/annotations/annotation.service";
import { AnnotationEventCardComponent } from "@shared/audio-event-card/annotation-event-card.component";
import { formlyConfig } from "@shared/formly/custom-inputs.module";
import { IconsModule } from "@shared/icons/icons.module";
import { generateAudioEvent } from "@test/fakes/AudioEvent";
import { generateBawApiError } from "@test/fakes/BawApiError";
import { generateProject } from "@test/fakes/Project";
import { generateRegion } from "@test/fakes/Region";
import { generateSite } from "@test/fakes/Site";
import { selectFromTypeahead } from "@test/helpers/html";
import { assertPageInfo } from "@test/helpers/pageRoute";
import { of, throwError } from "rxjs";
import { AnnotationExportComponent } from "./export.component";

// ng-mocks' MockComponent cannot mock the annotation search forms signal based
// view queries, so we use a minimal stub with the same public API.
@Component({ selector: "baw-annotation-search-form", template: "" })
class AnnotationSearchFormStubComponent {
  public readonly searchParameters =
    input.required<AnnotationSearchParameters>();
  public readonly searchParametersChange = output<AnnotationSearchParameters>();
}

// Real annotation cards render spectrograms, which are not needed to test the
// preview.
@Component({ selector: "baw-annotation-event-card", template: "" })
class AnnotationEventCardStubComponent {
  public readonly annotation = input.required<Annotation>();
}

describe("AnnotationExportComponent", () => {
  let spec: SpectatorRouting<AnnotationExportComponent>;
  let project: Project;
  let searchParameters: AnnotationSearchParameters;
  let audioEventsSpy: SpyObject<ShallowAudioEventsService>;

  const createComponent = createRoutingFactory({
    component: AnnotationExportComponent,
    imports: [FormlyModule.forRoot(formlyConfig), IconsModule],
    providers: [
      provideMockBawApi(),
      mockProvider(AnnotationService, {
        show: async (audioEvent: AudioEvent) =>
          ({ id: audioEvent.id }) as unknown as Annotation,
      }),
    ],
    overrideComponents: [
      [
        AnnotationExportComponent,
        {
          remove: {
            imports: [
              AnnotationSearchFormComponent,
              AnnotationEventCardComponent,
            ],
          },
          add: {
            imports: [
              AnnotationSearchFormStubComponent,
              AnnotationEventCardStubComponent,
            ],
          },
        },
      ],
    ],
  });

  interface SetupOptions {
    failProject?: boolean;
    noProject?: boolean;
    region?: Region;
    site?: Site;
  }

  function setup(
    projectData: Partial<ConstructorParameters<typeof Project>[0]> = {},
    { failProject = false, noProject = false, region, site }: SetupOptions = {},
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

    if (noProject) {
      delete resolvers["project"];
      delete data["project"];
    }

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

    audioEventsSpy = spec.inject(ShallowAudioEventsService);
    audioEventsSpy.filter.and.callFake(() => of(generateAudioEvents(3, 3)));

    spec.detectChanges();
  }

  function generateAudioEvents(count: number, total: number): AudioEvent[] {
    return Array.from({ length: count }, () => {
      const audioEvent = new AudioEvent(generateAudioEvent());
      const metadata: Meta = { paging: { page: 1, items: 24, total } };
      audioEvent.addMetadata(metadata);
      return audioEvent;
    });
  }

  const searchForm = () => spec.query(AnnotationSearchFormStubComponent)!;
  const formatSelect = () =>
    spec.query<HTMLSelectElement>("#export-format-input")!;
  const camtrapSection = () =>
    spec.query<HTMLElement>("[aria-labelledby='camtrap-dp-heading']");
  const nameInput = () => spec.query<HTMLInputElement>("#export-name-input")!;
  const preciseCoordinatesInput = () =>
    spec.query<HTMLInputElement>("#precise-coordinates-input")!;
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
  const sectionToggle = (title: string) =>
    spec.query<HTMLButtonElement>(`button[aria-label$='${title}']`)!;
  const previewCards = () => spec.queryAll(AnnotationEventCardStubComponent);
  const previewSummary = () => spec.query("#preview-summary");

  // Resolves the annotation service promises and renders the results.
  async function waitForPreview(): Promise<void> {
    await spec.fixture.whenStable();
    spec.detectChanges();
  }

  async function expandPreview(): Promise<void> {
    spec.click(sectionToggle("Preview"));
    await waitForPreview();
  }

  function selectFormat(value: "csv" | "camtrapDp"): void {
    spec.selectOption(formatSelect(), value);
    spec.detectChanges();
  }

  function form() {
    return spec.component.camtrapDpForm;
  }

  assertPageInfo(AnnotationExportComponent, "Export Annotations");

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

  describe("sections", () => {
    it("should render the annotation search and export parameters sections", () => {
      setup();

      const headings = spec.queryAll("baw-collapsible-section h3");

      expect(headings.map((heading) => heading.textContent?.trim())).toEqual([
        "Annotation Search",
        "Export Parameters",
      ]);
    });

    it("should expand the annotation search section by default", () => {
      setup();

      expect(sectionToggle("Annotation Search")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    });

    it("should collapse the annotation search section", () => {
      setup();

      spec.click(sectionToggle("Annotation Search"));

      expect(sectionToggle("Annotation Search")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    });

    it("should collapse the preview subsection by default", () => {
      setup();

      expect(sectionToggle("Preview")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    });

    it("should show the preview as a subsection below the filters", () => {
      setup();

      const section = spec.query("#export-annotation-search-content")!;
      const filters = section.querySelector("baw-annotation-search-form");
      const previewHeading = section.querySelector(
        "baw-collapsible-section h4",
      );

      expect(filters).toExist();
      expect(previewHeading).toHaveText("Preview");
      expect(
        filters!.compareDocumentPosition(previewHeading!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("should expand the export parameters section by default", () => {
      setup();

      expect(sectionToggle("Export Parameters")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    });

    it("should show the export settings in the export parameters section", () => {
      setup();

      const section = spec.query("#export-parameters-content")!;

      expect(section.querySelector("#export-format-input")).toExist();
      expect(
        section.querySelector("[aria-labelledby='camtrap-dp-heading']"),
      ).toExist();
    });
  });

  describe("preview", () => {
    it("should not request annotations while the preview is collapsed", () => {
      setup();

      expect(audioEventsSpy.filter).not.toHaveBeenCalled();
    });

    it("should request the filtered annotations when the preview is expanded", async () => {
      setup();

      await expandPreview();

      const { filter, sorting } = searchParameters.toFilter();
      expect(audioEventsSpy.filter).toHaveBeenCalledOnceWith({
        filter,
        sorting,
        paging: { page: 1, items: 24 },
        projection: { add: ["verificationSummary"] },
      });
    });

    it("should show an annotation card for each result", async () => {
      setup();

      await expandPreview();

      expect(previewCards()).toHaveLength(3);
      expect(previewSummary()).toHaveText("Displaying 3 of all 3 annotations.");
    });

    it("should show a message when there are no annotations", async () => {
      setup();
      audioEventsSpy.filter.and.callFake(() => of([]));

      await expandPreview();

      expect(previewCards()).toHaveLength(0);
      expect(spec.query(".no-results-message")).toHaveText(
        "No annotations found.",
      );
    });

    it("should not request annotations again when it is re-expanded", async () => {
      setup();
      await expandPreview();

      spec.click(sectionToggle("Preview"));
      await expandPreview();

      expect(audioEventsSpy.filter).toHaveBeenCalledTimes(1);
    });

    it("should reload the first page when the filters change", async () => {
      setup();
      await expandPreview();
      const newParameters = new AnnotationSearchParameters({
        routeProjectId: project.id,
        tags: "1,2",
      });

      searchForm().searchParametersChange.emit(newParameters);
      await waitForPreview();

      expect(audioEventsSpy.filter).toHaveBeenCalledTimes(2);
      expect(audioEventsSpy.filter.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({
          filter: newParameters.toFilter().filter,
          paging: { page: 1, items: 24 },
        }),
      );
    });

    it("should wait until the preview is expanded to load changed filters", async () => {
      setup();
      const newParameters = new AnnotationSearchParameters({
        routeProjectId: project.id,
        tags: "1,2",
      });

      searchForm().searchParametersChange.emit(newParameters);
      expect(audioEventsSpy.filter).not.toHaveBeenCalled();

      await expandPreview();

      expect(audioEventsSpy.filter).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ filter: newParameters.toFilter().filter }),
      );
    });

    it("should not show pagination for a single page of results", async () => {
      setup();

      await expandPreview();

      expect(spec.query("ngb-pagination")).not.toExist();
    });

    it("should load the selected page of results", async () => {
      setup();
      audioEventsSpy.filter.and.callFake(() => of(generateAudioEvents(24, 50)));
      await expandPreview();

      const pageTwoLink = spec
        .queryAll<HTMLAnchorElement>("ngb-pagination a.page-link")
        .find((link) => link.textContent?.trim() === "2");
      spec.click(pageTwoLink!);
      await waitForPreview();

      expect(audioEventsSpy.filter.calls.mostRecent().args[0].paging).toEqual({
        page: 2,
        items: 24,
      });
    });

    it("should limit the number of page links for many pages of results", async () => {
      setup();
      audioEventsSpy.filter.and.callFake(() =>
        of(generateAudioEvents(24, 2400)),
      );

      await expandPreview();

      const pageLinks = spec
        .queryAll<HTMLAnchorElement>("ngb-pagination a.page-link")
        .map((link) => link.textContent?.trim())
        .filter((text) => /^\d+$/.test(text ?? ""));
      // The nearby pages, followed by an ellipsis and the last page.
      expect(pageLinks).toEqual(["1", "2", "3", "100"]);
    });

    it("should show an error when the annotations cannot be loaded", async () => {
      setup();
      audioEventsSpy.filter.and.callFake(() =>
        throwError(() => generateBawApiError()),
      );

      await expandPreview();

      expect(spec.query("baw-error-handler")).toExist();
      expect(previewCards()).toHaveLength(0);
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

  describe("precise coordinates", () => {
    it("should render precise coordinates as a described checkbox", () => {
      setup();

      expect(preciseCoordinatesInput()).toHaveAttribute("type", "checkbox");
      expect(preciseCoordinatesInput()).not.toHaveAttribute("role", "switch");
      expect(preciseCoordinatesInput()).toHaveAttribute(
        "aria-describedby",
        "precise-coordinates-help",
      );
      expect(spec.query("label[for='precise-coordinates-input']")).toHaveText(
        "Precise coordinates",
      );
    });

    it("should not include precise coordinates by default", () => {
      setup();

      expect(preciseCoordinatesInput().checked).toBeFalse();
      expect(form().controls.preciseCoordinates.value).toBeFalse();
    });

    [
      PermissionLevel.reader,
      PermissionLevel.writer,
      PermissionLevel.owner,
    ].forEach((accessLevel) => {
      it(`should let a ${accessLevel} select precise coordinates`, () => {
        setup({ accessLevel });

        spec.click(preciseCoordinatesInput());

        expect(preciseCoordinatesInput().disabled).toBeFalse();
        expect(form().controls.preciseCoordinates.value).toBeTrue();
      });
    });

    it("should keep precise coordinates after switching formats", () => {
      setup();
      spec.click(preciseCoordinatesInput());

      selectFormat("csv");
      selectFormat("camtrapDp");

      expect(preciseCoordinatesInput().checked).toBeTrue();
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

  it("should log an error and not render the page when the route has no project", () => {
    const consoleErrorSpy = spyOn(console, "error");

    setup({}, { noProject: true });

    expect(consoleErrorSpy).toHaveBeenCalledOnceWith(
      "No project was found in the route",
    );
    expect(spec.query("h1")).not.toExist();
  });
});
