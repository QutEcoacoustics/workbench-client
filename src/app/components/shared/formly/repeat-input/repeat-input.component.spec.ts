import { FormGroup, ReactiveFormsModule } from "@angular/forms";
import { createHostFactory, SpectatorHost } from "@ngneat/spectator";
import { withFormlyBootstrap } from "@ngx-formly/bootstrap";
import {
  FormlyFieldConfig,
  FormlyFieldProps,
  FormlyForm,
  provideFormlyCore,
} from "@ngx-formly/core";
import { formlyConfig } from "../custom-inputs.module";

describe("RepeatInputComponent", () => {
  let spec: SpectatorHost<FormlyForm>;
  let form: FormGroup;
  let model: { people?: { name?: string }[] };

  const createHost = createHostFactory({
    component: FormlyForm,
    imports: [ReactiveFormsModule],
    providers: [provideFormlyCore([...withFormlyBootstrap(), formlyConfig])],
  });

  function setup(
    props: FormlyFieldProps & Record<string, unknown> = {},
    people: { name?: string }[] = [{}],
  ): void {
    form = new FormGroup({});
    model = { people };
    const fields: FormlyFieldConfig[] = [
      {
        key: "people",
        type: "repeat",
        props: { label: "People", addText: "Add person", ...props },
        fieldArray: {
          fieldGroup: [
            { key: "name", type: "input", props: { label: "Name" } },
          ],
        },
      },
    ];

    spec = createHost(
      '<formly-form [form]="form" [fields]="fields" [model]="model" />',
      { hostProps: { form, fields, model } },
    );
  }

  const items = () => spec.queryAll(".repeat-item");
  const nameInputs = () =>
    spec.queryAll<HTMLInputElement>(".repeat-item input");
  const addButton = () => spec.query<HTMLButtonElement>(".add-item-button")!;
  const removeButtons = () =>
    spec.queryAll<HTMLButtonElement>(".remove-item-button");

  it("should render the label and description", () => {
    setup({ description: "Everyone involved." });

    expect(spec.query("baw-repeat-input legend")).toHaveText("People");
    expect(spec.query("baw-repeat-input p")).toHaveText("Everyone involved.");
  });

  it("should render an item for each value in the model", () => {
    setup({}, [{ name: "Jane" }, { name: "Sam" }]);

    expect(items()).toHaveLength(2);
    expect(nameInputs()[1].value).toBe("Sam");
  });

  it("should render the add button text", () => {
    setup();

    expect(addButton()).toHaveText("Add person");
  });

  it("should add an item", () => {
    setup();

    spec.click(addButton());

    expect(items()).toHaveLength(2);
    expect(form.value.people).toHaveLength(2);
  });

  it("should remove an item", () => {
    setup({}, [{ name: "Jane" }, { name: "Sam" }]);

    spec.click(removeButtons()[1]);

    expect(items()).toHaveLength(1);
    expect(form.value.people).toEqual([{ name: "Jane" }]);
  });

  it("should not allow removing items below the minimum", () => {
    setup({ minItems: 1 });

    expect(removeButtons()[0].disabled).toBeTrue();
  });

  it("should allow removing items above the minimum", () => {
    setup({ minItems: 1 }, [{}, {}]);

    expect(removeButtons().map((button) => button.disabled)).toEqual([
      false,
      false,
    ]);
  });
});
