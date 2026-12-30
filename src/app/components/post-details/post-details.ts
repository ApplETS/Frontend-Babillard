import {
  Component,
  computed,
  inject,
  input,
  model,
  OnInit,
  output,
  signal,
  viewChild,
} from "@angular/core";
import {
  debounce,
  disabled,
  FieldTree,
  form,
  FormField,
  maxLength,
  required,
  submit,
  TreeValidationResult,
  validate,
  FormRoot,
  minLength,
} from "@angular/forms/signals";
import { Combobox } from "@components/combobox/combobox";
import { FaIconComponent } from "@fortawesome/angular-fontawesome";
import { faMobileScreen, faXmark } from "@fortawesome/free-solid-svg-icons";
import { TranslocoDirective, TranslocoPipe } from "@jsverse/transloco";
import { Constants } from "@models/constants";
import { Event as ModelEvent } from "@models/event";
import { EventState } from "@models/event-state";
import { ModalMode } from "@models/modal-mode";
import { Tag } from "@models/tag";
import {
  OrganizerEventService,
  PostDetailsDTO,
  unauthrorizedKey,
} from "@services/organizerEventService/organizer-event.service";
import { TagService } from "@services/tagService/tag-service";
import { MarkdownComponent } from "ngx-markdown";
import { ImageCroppedEvent, ImageCropperComponent } from "ngx-image-cropper";
import { InputWrapper } from "@components/input-wrapper/input-wrapper";
import { ApprovalService } from "@services/approvalService/approval.service";
import { FormSubmittingIndicator } from "@components/form-submitting-indicator/form-submitting-indicator";

@Component({
  selector: "app-post-details",
  imports: [
    TranslocoDirective,
    FaIconComponent,
    FormField,
    TranslocoPipe,
    Combobox,
    MarkdownComponent,
    ImageCropperComponent,
    FormRoot,
    InputWrapper,
    FormSubmittingIndicator,
  ],
  styles: `
    @reference "#styles.css";

    .disabled {
      @apply border border-base-content rounded-lg;
    }
  `,
  templateUrl: "./post-details.html",
})
export class PostDetails implements OnInit {
  modalMode = model.required<ModalMode>();
  event = input<ModelEvent | null>(null);

  showPreview = signal(false);
  tags = signal<Tag[]>([]);

  /**
   * Indicates whether the modal asks for a refresh
   */
  closed = output<boolean>();

  tagService = inject(TagService);
  organizerEventService = inject(OrganizerEventService);
  approvalService = inject(ApprovalService);
  protected readonly Constants = Constants;
  private readonly defaultForm: PostDetailsForm = {
    content: "",
    eventStartDate: null,
    eventEndDate: null,
    imageUrl: "",
    imageAltText: "",
    publicationDate: null,
    tags: [],
    title: "",
  } as const;

  postForm = form<PostDetailsForm>(signal<PostDetailsForm>(this.defaultForm), (schema) => {
    debounce(schema, 300);
    required(schema.title, { when: () => this.modalMode() !== ModalMode.moderator });
    required(schema.content, { when: () => this.modalMode() !== ModalMode.moderator });
    required(schema.eventStartDate, { when: () => this.modalMode() !== ModalMode.moderator });
    required(schema.eventEndDate, { when: () => this.modalMode() !== ModalMode.moderator });
    required(schema.imageAltText, { when: () => this.modalMode() !== ModalMode.moderator });
    minLength(schema.tags, 1, { message: "post.modal.noTagsError" });
    maxLength(schema.tags, 5, { message: "post.modal.tooManyTagsError" });
    validate(schema.eventStartDate, ({ value, valueOf }) => {
      const startDate = value();
      const endDate = valueOf(schema.eventEndDate);

      if (startDate && endDate && startDate > endDate) {
        return {
          kind: "invalidRange",
          message: "Event start date cannot be after event end date",
        };
      }

      return null;
    });
    disabled(schema, () => {
      switch (this.modalMode()) {
        case ModalMode.view:
        case ModalMode.delete:
        case ModalMode.moderator:
          return true;
        default:
          return false;
      }
    });
    disabled(schema.eventEndDate, () => this.postForm.eventStartDate().invalid());
  });

  deleteConfirmationOpened = signal(false);
  deleteConfirmationForm = form<string>(signal(""), (schema) => {
    required(schema);
    validate(schema, ({ value }) => {
      if (value() !== this.event()?.title) {
        return { kind: "mismatch" };
      }
      return null;
    });
    disabled(schema, () => this.modalMode() !== ModalMode.delete);
  });

  cropMenuOpened = signal(false);
  temporaryCroppedImageEvent = signal<ImageCroppedEvent | null>(null);

  combobox = viewChild.required(Combobox);

  protected readonly ModalMode = ModalMode;
  protected readonly EventState = EventState;
  protected readonly mobileScreenIcon = faMobileScreen;
  protected readonly faXmark = faXmark;

  modalTitle = computed(() => {
    switch (this.modalMode()) {
      case ModalMode.create:
        return "post.modal.create-page-title";
      case ModalMode.modify:
        return "post.modal.modify-page-title";
      case ModalMode.duplicate:
        return "post.modal.duplicate-page-title";
      case ModalMode.moderator:
        return "post.modal.moderator-page-title";
      default:
        return "";
    }
  });

  submitButtonLabel = computed(() => {
    switch (this.modalMode()) {
      case ModalMode.create:
      case ModalMode.duplicate:
        return "post.modal.submit-button";
      case ModalMode.modify:
        return "post.modal.resubmit-button";
      default:
        return "";
    }
  });

  canAddTag = computed(
    () =>
      !this.postForm.tags().disabled() &&
      this.postForm.tags().value().length < this.postForm.tags().maxLength!()!
  );

  availableTags = computed(() =>
    this.tags()
      .filter((tag) => !this.postForm.tags().value().includes(tag.id))
      .map((tag) => ({ id: tag.id, name: tag.name })),
  );

  imageUrl = computed(
    () => this.cropImageForm.imageUrl().value() ?? this.postForm.imageUrl().value(),
  );
  imageUrlDefined = computed(() => this.imageUrl() !== "");

  async ngOnInit(): Promise<void> {
    this.tags.set(await this.tagService.getAllTags());
    if (this.event() !== null && this.modalMode() !== ModalMode.create) {
      this.postForm().value.set({
        content: this.event()?.content ?? "",
        eventStartDate:
          this.event()?.eventStartDate == null ? null : Date.parse(this.event()!.eventStartDate),
        eventEndDate:
          this.event()?.eventEndDate == null ? null : Date.parse(this.event()!.eventEndDate),
        imageUrl: this.event()?.imageUrl ?? "",
        imageAltText: this.event()?.imageAltText ?? "",
        publicationDate:
          this.event()?.publicationDate == null ? null : Date.parse(this.event()!.publicationDate!),
        tags: this.event()?.tags.map((t) => t.id) ?? [],
        title: this.event()?.title ?? "",
      });
    }
  }

  removeTag(tagId: string) {
    this.postForm.tags().value.update((tags) => tags.filter((label) => label !== tagId));
  }

  addTag(tagId: string) {
    this.postForm.tags().value.update((tags) => [...tags, tagId]);
    this.combobox().reset();
  }

  fileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files[0]) {
      return;
    }

    const file = input.files[0];
    this.cropImageForm.image().value.set(file);
    this.cropMenuOpened.set(true);
  }

  cropImageForm = form<CropImageForm>(
    signal<CropImageForm>({ image: null, croppedImage: null, imageUrl: "" }),
    (schema) => {
      required(schema.image, {
        when: () => this.modalMode() !== ModalMode.moderator && this.event() === null,
        message: "post.modal.image-required-error",
      });
      required(schema.croppedImage, {
        when: () => this.modalMode() !== ModalMode.moderator && this.event() === null,
        message: "post.modal.image-required-error",
      });
      required(schema.imageUrl, {
        when: () => this.modalMode() !== ModalMode.moderator && this.event() === null,
        message: "post.modal.image-required-error",
      });
      validate(schema.image, ({ valueOf }) => {
        const image = valueOf(schema.image);
        if (!image) {
          return null;
        }

        if (!image.type.startsWith("image/")) {
          return { kind: "invalidType", message: "post.modal.image-type-error" };
        }

        return null;
      });
      disabled(schema, () => this.postForm().disabled());
    },
  );

  cropImage(e: ImageCroppedEvent) {
    this.cropImageForm.croppedImage().value.set(e.blob ?? null);
    this.cropImageForm.imageUrl().value.set(e.objectUrl ?? "");
    this.cropMenuOpened.set(false);
  }

  resetCropImageForm() {
    this.cropImageForm.croppedImage().value.set(null);
    this.cropImageForm.image().value.set(null);
    this.cropImageForm.imageUrl().value.set(null);
  }

  resetDeleteConfirmationForm() {
    this.deleteConfirmationForm().value.set("");
    this.deleteConfirmationOpened.set(false);
  }

  async handleDelete() {
    if (this.deleteConfirmationForm().invalid()) {
      return;
    }

    const success = await submit(this.deleteConfirmationForm, (field) => this.deleteEvent(field));
    if (success) this.closed.emit(true);
  }

  private async deleteEvent(field: FieldTree<string>): Promise<TreeValidationResult> {
    try {
      const eventId = this.event()!.id;
      await this.organizerEventService.deleteEvent(eventId);
    } catch (e: unknown) {
      if (!(e instanceof Error)) {
        return { kind: "serverError", fieldTree: field };
      }

      if (e.message === "Unable") {
        return { kind: "unable", fieldTree: field };
      } else {
        return { kind: "serverError", fieldTree: field };
      }
    }
  }

  async handleDraft() {
    if (this.postForm().invalid() || this.cropImageForm().invalid()) {
      this.postForm().markAsDirty();
      this.cropImageForm().markAsDirty();
      return;
    }

    const success = await submit(this.postForm, (field) => this.submitForm(field));
    if (success) this.closed.emit(true);
  }

  private async submitForm(form: FieldTree<PostDetailsForm>): Promise<TreeValidationResult> {
    try {
      const value = form().value();
      const dto: PostDetailsDTO = {
        ...value,
        image: this.cropImageForm.croppedImage().value(),
        publicationDate: null,
        eventEndDate: null,
        eventStartDate: null,
      };
      dto.eventEndDate = value.eventEndDate ? new Date(value.eventEndDate).toISOString() : null;
      dto.eventStartDate = value.eventStartDate
        ? new Date(value.eventStartDate).toISOString()
        : null;
      dto.publicationDate = value.publicationDate
        ? new Date(value.publicationDate).toISOString()
        : null;
      if (dto.tags.length === 0) {
        dto.tags = null!;
      }

      if (this.modalMode() === ModalMode.modify && this.event() !== null) {
        await this.organizerEventService.updateDraft(dto, this.event()!.id);
      } else {
        await this.organizerEventService.postDraft(dto);
      }
    } catch (e: unknown) {
      if (!(e instanceof Error)) {
        return { kind: "serverError", message: "post.modal.post-error-toast-message" };
      }

      if (Constants.badParameterPattern.test(e.message)) {
        const field = e.message.substring(e.message.lastIndexOf("_") + 1).toLowerCase();
        switch (field) {
          case "tags":
            return {
              kind: "maxLength",
              message: "post.modal.tooManyTagsError",
              fieldTree: form.tags,
            };
          case "image":
            return [
              {
                kind: "required",
                message: "post.modal.image-required-error",
                fieldTree: this.cropImageForm.image,
              },
              {
                kind: "required",
                message: "post.modal.image-required-error",
                fieldTree: this.cropImageForm.imageUrl,
              },
            ];
          default:
            return { kind: "serverError", message: "post.modal.post-error-toast-message" };
        }
      } else if (e.message === unauthrorizedKey) {
        return {
          kind: "serverError",
          message:
            this.event() !== null
              ? "post.modal.error-unauthorized-edit"
              : "post.modal.error-unauthorized-create",
        };
      } else {
        return { kind: "serverError", message: "post.modal.post-error-toast-message" };
      }
    }
  }

  resetRefusalForm() {
    this.statusForm().value.set("");
    this.showRefusalForm.set(false);
  }

  async handleApproval() {
    if (this.modalMode() !== ModalMode.moderator) {
      return;
    }

    const success = await submit(this.statusForm, (field) =>
      this.submitApprovalForm(field, EventState.Approved),
    );
    if (success) this.closed.emit(true);
  }

  async handleRefusal() {
    if (this.modalMode() !== ModalMode.moderator) {
      return;
    }

    if (this.statusForm().invalid()) {
      this.statusForm().markAsDirty();
      return;
    }

    const success = await submit(this.statusForm, (field) =>
      this.submitApprovalForm(field, EventState.Denied),
    );
    if (success) this.closed.emit(true);
  }

  private async submitApprovalForm(
    form: FieldTree<string>,
    eventStatus: EventState,
  ): Promise<TreeValidationResult> {
    try {
      await this.approvalService.setApprovalEventStatus(
        this.event()!.id,
        eventStatus,
        form().value(),
      );
    } catch {
      return { kind: "serverError", message: "approval.modal.error-toast-message" };
    }
  }

  showRefusalForm = signal(false);
  statusForm = form<string>(signal(""), (schema) => {
    required(schema, { when: () => this.showRefusalForm(), message: "approval.give-reason" });
    validate(schema, ({ value }) => {
      if (!this.showRefusalForm() || value().length === 0) {
        return null;
      }

      if (value().trim().length === 0) {
        return { kind: "required", message: "approval.give-reason" };
      }

      return null;
    });
    disabled(schema, () => this.modalMode() !== ModalMode.moderator);
  });
}

export interface CropImageForm {
  image: File | null;
  croppedImage: Blob | null;
  imageUrl: string | null;
}

export interface PostDetailsForm {
  imageUrl: string;
  title: string;
  content: string;
  publicationDate: number | null;
  eventStartDate: number | null;
  eventEndDate: number | null;
  tags: string[];
  imageAltText: string;
}
