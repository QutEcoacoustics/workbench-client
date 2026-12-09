import { HttpTestingController } from "@angular/common/http/testing";
import { Component, input, output } from "@angular/core";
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
import { AnnotationService } from "@services/models/annotations/annotation.service";
import { AnnotationEventCardComponent } from "@shared/audio-event-card/annotation-event-card.component";
import { IconsModule } from "@shared/icons/icons.module";
import { generateAudioEvent } from "@test/fakes/AudioEvent";
import { generateBawApiError } from "@test/fakes/BawApiError";
import { generateProject } from "@test/fakes/Project";
import { generateRegion } from "@test/fakes/Region";
import { generateSite } from "@test/fakes/Site";
import { selectFromTypeahead } from "@test/helpers/html";
import { assertPageInfo } from "@test/helpers/pageRoute";
import { testFormImports } from "@test/helpers/testbed";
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
    imports: [...testFormImports, IconsModule],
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
  const exportModel = () => spec.component["exportModel"];
  const formatSelect = () => spec.query<HTMLSelectElement>("#export-format")!;
  const formatDescription = () =>
    formatSelect().parentElement!.querySelector("small");
  const nameInput = () => spec.query<HTMLInputElement>("#export-name");
  const preciseCoordinatesInput = () =>
    spec.query<HTMLInputElement>("#export-precise-coordinates-checkbox")!;
  const contributorItems = () => spec.queryAll("baw-repeat-input .repeat-item");
  const addContributorButton = () =>
    spec.query<HTMLButtonElement>("baw-repeat-input .add-item-button")!;
  const removeContributorButtons = () =>
    spec.queryAll<HTMLButtonElement>("baw-repeat-input .remove-item-button");
  const captureMethodInput = (value: string) =>
    spec.query<HTMLInputElement>(
      `input[id^='export-capture-method'][value='${value}']`,
    )!;
  const samplingDesignSelect = () =>
    spec.query<HTMLSelectElement>("#export-sampling-design")!;
  const licenseInput = () =>
    spec.query<HTMLInputElement>("#export-emit-project-license-checkbox")!;
  const timezoneField = () => spec.query<HTMLElement>("baw-timezone-input")!;
  const generateButton = () =>
    spec.query<HTMLButtonElement>("#generate-export-button")!;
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

  /** Finds a contributor's input by the text of its label. */
  function contributorInput(index: number, label: string): HTMLInputElement {
    const item = contributorItems()[index];
    const labelElement = Array.from(item.querySelectorAll("label")).find(
      (element) => element.textContent?.replace("*", "").trim() === label,
    )!;
    return item.querySelector<HTMLInputElement>(
      `#${CSS.escape(labelElement.htmlFor)}`,
    )!;
  }

  // formly re-evaluates expressions (e.g. hiding the Camtrap DP settings) once
  // the zone is stable, so we wait for it before checking the page.
  async function selectFormat(label: "Camtrap DP" | "CSV"): Promise<void> {
    const select = formatSelect();
    select.selectedIndex = Array.from(select.options).findIndex(
      (option) => option.text.trim() === label,
    );
    select.dispatchEvent(new Event("change"));
    spec.detectChanges();
    await spec.fixture.whenStable();
    spec.detectChanges();
  }

  function control(path: string) {
    return form().get(path)!;
  }

  function form() {
    return spec.component.exportForm;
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

    it("should add the route scoped filter to the export form", () => {
      setup();

      expect(control("filter").value).toEqual(
        searchParameters.toFilter().filter,
      );
    });

    it("should update the export form filter when the filters change", () => {
      setup();
      const newParameters = new AnnotationSearchParameters({
        routeProjectId: project.id,
        tags: "1,2",
      });

      searchForm().searchParametersChange.emit(newParameters);

      expect(control("filter").value).toEqual(newParameters.toFilter().filter);
      expect(exportModel().filter).toEqual(newParameters.toFilter().filter);
    });
  });

  describe("sections", () => {
    it("should render the annotation filter, preview and export parameters sections", () => {
      setup();

      const headings = spec.queryAll("baw-collapsible-section h3");

      expect(headings.map((heading) => heading.textContent?.trim())).toEqual([
        "Annotation Filter",
        "Preview",
        "Export Parameters",
      ]);
    });

    it("should expand the annotation filter section by default", () => {
      setup();

      expect(sectionToggle("Annotation Filter")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    });

    it("should collapse the annotation filter section", () => {
      setup();

      spec.click(sectionToggle("Annotation Filter"));

      expect(sectionToggle("Annotation Filter")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    });

    it("should collapse the preview section by default", () => {
      setup();

      expect(sectionToggle("Preview")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    });

    it("should show the preview section after the annotation filter section", () => {
      setup();

      const search = spec.query("#export-annotation-search-content")!;
      const preview = spec.query("#export-preview-content")!;

      expect(search).not.toContain(preview);
      expect(
        search.compareDocumentPosition(preview) &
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

      expect(section.querySelector("formly-form #export-name")).toExist();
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

      expect(control("exportType").value).toBe("camtrap_dp");
      expect(nameInput()).toExist();
    });

    it("should hide the Camtrap DP settings when CSV is selected", async () => {
      setup();

      await selectFormat("CSV");

      expect(control("exportType").value).toBe("csv");
      expect(nameInput()).not.toExist();
      expect(spec.query("baw-repeat-input")).not.toExist();
    });

    it("should explain that CSV exports are not available yet", async () => {
      setup();

      await selectFormat("CSV");

      expect(formatDescription()).toHaveText(
        "CSV exports are not available yet.",
      );
    });

    it("should not let invalid Camtrap DP settings invalidate a CSV export", async () => {
      setup();
      expect(form().invalid).toBeTrue();

      await selectFormat("CSV");

      expect(form().valid).toBeTrue();
    });

    it("should preserve Camtrap DP values when switching back from CSV", async () => {
      setup();
      spec.typeInElement("My export", nameInput()!);
      spec.typeInElement("Jane Smith", contributorInput(0, "Title"));
      spec.click(captureMethodInput("continuous"));

      await selectFormat("CSV");
      await selectFormat("Camtrap DP");

      expect(nameInput()!.value).toBe("My export");
      expect(contributorInput(0, "Title").value).toBe("Jane Smith");
      expect(captureMethodInput("continuous").checked).toBeTrue();
    });
  });

  describe("name", () => {
    it("should show the project name as the name placeholder", () => {
      setup({ name: "Wet season" });

      expect(nameInput()!.value).toBe("");
      expect(nameInput()).toHaveAttribute("placeholder", "Wet season");
    });

    it("should show the project name as the name placeholder on the region route", () => {
      setup(
        { name: "Wet season" },
        { region: new Region(generateRegion({ name: "Northern sites" })) },
      );

      expect(nameInput()).toHaveAttribute("placeholder", "Wet season");
    });

    it("should show the project name as the name placeholder on the point route", () => {
      const region = new Region(generateRegion());
      const point = new Site(
        generateSite({ name: "Creek bed", regionId: region.id }),
      );
      setup({ name: "Wet season" }, { region, site: point });

      expect(nameInput()).toHaveAttribute("placeholder", "Wet season");
    });

    it("should be invalid when the name is empty", () => {
      setup();

      spec.typeInElement("", nameInput()!);

      expect(control("name").hasError("required")).toBeTrue();
    });

    it("should be invalid when the name is shorter than 2 characters", () => {
      setup();

      spec.typeInElement("a", nameInput()!);

      expect(control("name").hasError("minLength")).toBeTrue();
    });

    it("should be invalid when the name is longer than 255 characters", () => {
      setup();

      control("name").setValue("a".repeat(256));

      expect(control("name").hasError("maxLength")).toBeTrue();
    });
  });

  describe("precise coordinates", () => {
    it("should render precise coordinates as a checkbox with a label and description", () => {
      setup();

      expect(preciseCoordinatesInput()).toHaveAttribute("type", "checkbox");
      expect(
        spec.query("label.form-label[for='export-precise-coordinates']"),
      ).toHaveText("Precise coordinates");
      expect(
        preciseCoordinatesInput()
          .closest("div:has(> small)")!
          .querySelector("small"),
      ).toHaveText("Only project owners can export precise coordinates.");
    });

    it("should not include precise coordinates by default", () => {
      setup();

      expect(preciseCoordinatesInput().checked).toBeFalse();
      expect(control("preciseCoordinates").value).toBeFalse();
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
        expect(control("preciseCoordinates").value).toBeTrue();
      });
    });

    it("should keep precise coordinates after switching formats", async () => {
      setup();
      spec.click(preciseCoordinatesInput());

      await selectFormat("CSV");
      await selectFormat("Camtrap DP");

      expect(preciseCoordinatesInput().checked).toBeTrue();
    });
  });

  describe("contributors", () => {
    it("should start with one contributor with the contributor role", () => {
      setup();

      expect(contributorItems()).toHaveLength(1);
      expect(control("options.contributors.0.role").value).toBe("contributor");
    });

    it("should add a contributor", () => {
      setup();

      spec.click(addContributorButton());

      expect(contributorItems()).toHaveLength(2);
      expect(control("options.contributors.1.role").value).toBe("contributor");
    });

    it("should remove a contributor", () => {
      setup();
      spec.click(addContributorButton());

      spec.click(removeContributorButtons()[1]);

      expect(contributorItems()).toHaveLength(1);
    });

    it("should not allow removing the last contributor", () => {
      setup();

      expect(removeContributorButtons()[0].disabled).toBeTrue();
    });

    it("should require a contributor title", () => {
      setup();

      spec.typeInElement("", contributorInput(0, "Title"));
      spec.blur(contributorInput(0, "Title"));

      expect(contributorInput(0, "Title")).toHaveClass("is-invalid");
    });

    it("should not require the optional contributor fields", () => {
      setup();

      spec.typeInElement("Jane Smith", contributorInput(0, "Title"));

      expect(control("options.contributors").valid).toBeTrue();
    });

    it("should validate the contributor email", () => {
      setup();

      spec.typeInElement("not an email", contributorInput(0, "Email"));
      spec.blur(contributorInput(0, "Email"));

      expect(
        control("options.contributors.0.email").hasError("email"),
      ).toBeTrue();
      expect(contributorInput(0, "Email")).toHaveClass("is-invalid");
    });

    [
      "not a url",
      "ftp://example.com",
      "example.com",
      "http://example.com",
    ].forEach((value) => {
      it(`should reject the contributor website "${value}"`, () => {
        setup();

        spec.typeInElement(value, contributorInput(0, "Website"));

        expect(
          control("options.contributors.0.path").hasError("pattern"),
        ).toBeTrue();
      });
    });

    it("should accept an https contributor website", () => {
      setup();

      spec.typeInElement(
        "https://example.com/jane",
        contributorInput(0, "Website"),
      );

      expect(control("options.contributors.0.path").valid).toBeTrue();
    });
  });

  describe("capture method", () => {
    it("should be invalid when no capture method is selected", () => {
      setup();

      expect(
        control("options.projectCaptureMethod").hasError("required"),
      ).toBeTrue();
    });

    it("should store the selected capture methods", () => {
      setup();

      spec.click(captureMethodInput("recordingSchedule"));
      spec.click(captureMethodInput("activityDetection"));

      expect(control("options.projectCaptureMethod").value).toEqual(
        jasmine.arrayWithExactContents([
          "activityDetection",
          "recordingSchedule",
        ]),
      );
    });

    it("should remove a capture method when it is unchecked", () => {
      setup();
      spec.click(captureMethodInput("continuous"));

      spec.click(captureMethodInput("continuous"));

      expect(control("options.projectCaptureMethod").value).toEqual([]);
    });
  });

  describe("sampling design", () => {
    it("should default to simple random", () => {
      setup();

      expect(samplingDesignSelect().selectedOptions[0]).toHaveText(
        "Simple random",
      );
      expect(control("options.projectSamplingDesign").value).toBe(
        "simpleRandom",
      );
    });
  });

  describe("timezone", () => {
    it("should not override the timezone by default", () => {
      setup();

      expect(control("options.forcedTimezone").value).toBeFalsy();
    });

    it("should store the timezone identifier when a timezone is selected", fakeAsync(() => {
      setup();

      selectFromTypeahead(spec, timezoneField(), "Brisbane");

      expect(control("options.forcedTimezone").value).toBe(
        "Australia/Brisbane",
      );
    }));
  });

  describe("project licence", () => {
    it("should not include the project licence by default", () => {
      setup();

      expect(control("options.emitProjectLicense").value).toBeFalse();
      expect(licenseInput().checked).toBeFalse();
    });

    it("should let the user include a custom project licence", () => {
      setup({ license: "a".repeat(33) });

      spec.click(licenseInput());

      expect(licenseInput().disabled).toBeFalse();
      expect(control("options.emitProjectLicense").value).toBeTrue();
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

    it("should not make any export or download requests", async () => {
      setup();
      const httpMock = spec.inject(HttpTestingController);

      await selectFormat("CSV");
      await selectFormat("Camtrap DP");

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
