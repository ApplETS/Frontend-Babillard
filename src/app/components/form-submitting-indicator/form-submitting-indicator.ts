import { Component, input } from "@angular/core";
import { FieldState, FieldTree } from "@angular/forms/signals";
import { TranslocoPipe } from "@jsverse/transloco";

@Component({
  selector: "app-form-submitting-indicator",
  imports: [TranslocoPipe],
  templateUrl: "./form-submitting-indicator.html",
})
export class FormSubmittingIndicator {
  form = input.required<FieldState<unknown>>();
  submittingMessage = input<string>("form-submitting-indicator.submitting");
}
