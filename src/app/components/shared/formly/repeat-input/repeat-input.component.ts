import { Component } from "@angular/core";
import { FieldArrayType, FormlyModule } from "@ngx-formly/core";

/**
 * Repeat Input
 * A list of sub-forms that can be added and removed, based on
 * https://formly.dev/examples/advanced/repeating-section
 */
@Component({
  selector: "baw-repeat-input",
  template: `
    <fieldset class="mb-3">
      @if (props.label) {
        <legend class="fs-6 mb-0">
          {{ props.label + (props.required ? " *" : "") }}
        </legend>
      }

      @if (props.description) {
        <p class="form-text mt-0 mb-0">{{ props.description }}</p>
      }

      @for (item of field.fieldGroup; track item; let i = $index) {
        <div class="repeat-item border rounded p-3 mb-2">
          <formly-field [field]="item" />

          <button
            type="button"
            class="remove-item-button btn btn-sm btn-outline-danger"
            [disabled]="!canRemove"
            (click)="remove(i)"
          >
            Remove
          </button>
        </div>
      }

      <button
        type="button"
        class="add-item-button btn btn-sm btn-outline-primary"
        (click)="add()"
      >
        {{ props["addText"] ?? "Add" }}
      </button>
    </fieldset>
  `,
  imports: [FormlyModule],
})
export class RepeatInputComponent extends FieldArrayType {
  public get canRemove(): boolean {
    return this.field.fieldGroup!.length > (this.props["minItems"] ?? 0);
  }
}
