import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from "@angular/core";
import { FaIconComponent } from "@fortawesome/angular-fontawesome";
import { DocsLinkKey, DocsService } from "@services/docs/docs.service";
import { defaultDocsIcon } from "src/app/app.menus";

/** Link to a docs article */
@Component({
  selector: "baw-docs",
  template: `
    <a
      class="docs-link"
      target="_blank"
      rel="help noopener"
      [href]="url()"
      [attr.title]="details().title"
    >
      <fa-icon class="me-1" [icon]="icon"></fa-icon>
      <ng-content>{{ details().text }}</ng-content>
      <span class="visually-hidden"> (opens in a new tab)</span>
    </a>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FaIconComponent],
})
export class DocsComponent {
  private readonly docs = inject(DocsService);

  public readonly link = input.required<DocsLinkKey>();

  protected readonly icon = defaultDocsIcon;
  protected readonly url = computed(() => this.docs.url(this.link()));
  protected readonly details = computed(() => this.docs.details(this.link()));
}
