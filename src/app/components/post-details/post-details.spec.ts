import { ComponentFixture, TestBed } from "@angular/core/testing";

import { CropImageForm, PostDetails, PostDetailsForm } from "./post-details";
import { TagService } from "@services/tagService/tag-service";
import { Tag } from "@models/tag";
import { TranslocoTestingModule } from "@jsverse/transloco";
import { FieldTree, form, FormField } from "@angular/forms/signals";
import { FaIconComponent } from "@fortawesome/angular-fontawesome";
import { ModalMode } from "@models/modal-mode";
import { inputBinding, NO_ERRORS_SCHEMA, signal, twoWayBinding } from "@angular/core";
import { Combobox } from "@components/combobox/combobox";
import { OrganizerEventService } from "@services/organizerEventService/organizer-event.service";
import { EventState } from "@models/event-state";
import { Event as ModelEvent } from "@models/event";
import { MarkdownService } from "ngx-markdown";
import { ImageCroppedEvent } from "ngx-image-cropper";
import { ApprovalService } from "@services/approvalService/approval.service";

describe("PreviewDetails", () => {
  let component: PostDetails;
  let fixture: ComponentFixture<PostDetails>;

  const tagService = {
    getAllTags: vi.fn(),
  };

  const organizerEventService = {
    postDraft: vi.fn(),
    updateDraft: vi.fn(),
    deleteEvent: vi.fn(),
  };

  const approvalService = {
    setApprovalEventStatus: vi.fn(),
  };

  const closedCount = signal(0);
  const event = signal<ModelEvent | null>(null);
  const modalMode = signal(ModalMode.create);

  const approvalEvent: ModelEvent = {
    id: "1",
    title: "Test Event",
    eventEndDate: new Date().toISOString(),
    eventStartDate: new Date().toISOString(),
    imageAltText: "Test Image Alt Text",
    imageUrl: "https://example.com/image.jpg",
    organizer: null,
    publicationDate: new Date().toISOString(),
    state: EventState.OnHold,
    tags: [],
    content: "Test Content",
  };

  let postForm: FieldTree<PostDetailsForm>;
  let deleteForm: FieldTree<string>;
  let cropForm: FieldTree<CropImageForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PostDetails,
        FormField,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {},
            fr: {},
          },
          translocoConfig: {
            availableLangs: ["en", "fr"],
            defaultLang: "en",
          },
        }),
        Combobox,
      ],
      providers: [
        { provide: TagService, useValue: tagService },
        { provide: OrganizerEventService, useValue: organizerEventService },
        { provide: ApprovalService, useValue: approvalService },
        MarkdownService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PostDetails, {
      bindings: [twoWayBinding("modalMode", modalMode), inputBinding("event", event)],
    });
    component = fixture.componentInstance;
    tagService.getAllTags.mockReturnValue(Promise.resolve<Tag[]>([]));
    closedCount.set(0);
    postForm = component.postForm;
    deleteForm = component.deleteConfirmationForm;
    cropForm = component.cropImageForm;
    component.closed.subscribe(() => closedCount.update((count) => count + 1));
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.clearAllMocks();
    event.set(null);
    deleteForm().value.set("");
  });

  function setValidForm() {
    postForm.title().value.update(() => "Test Title");
    postForm.content().value.update(() => "Test Content");
    postForm.eventStartDate().value.update(() => Date.now());
    postForm.eventEndDate().value.update(() => Date.now());
    postForm.imageAltText().value.update(() => "Test Image Alt Text");
    postForm.tags().value.update(() => ["tag1", "tag2"]);
    setValidCropForm();
  }

  function setValidCropForm() {
    cropForm.image().value.update(() => new File([""], "image.jpg", { type: "image/jpeg" }));
    cropForm.croppedImage().value.update(() => new Blob());
    cropForm.imageUrl().value.update(() => "https://example.com/image.jpg");
  }

  it("should create and call TagService.getAllTags()", () => {
    expect(component).toBeTruthy();
    expect(tagService.getAllTags).toHaveBeenCalled();
  });

  it("should set form value from event when event is not null and modalMode is not create", async () => {
    tagService.getAllTags.mockReturnValue(
      Promise.resolve([{ id: "tag1", name: "Tag 1", createdAt: "", updatedAt: "" }]),
    );
    const eventValue: ModelEvent = {
      id: "1",
      title: "Test Event",
      content: "Test Content",
      imageUrl: "https://example.com/image.jpg",
      imageAltText: "Test Image Alt Text",
      eventStartDate: new Date().toISOString(),
      eventEndDate: new Date().toISOString(),
      publicationDate: new Date().toISOString(),
      organizer: null,
      tags: [{ id: "tag1", name: "Tag 1", createdAt: "", updatedAt: "" }],
      state: EventState.Draft,
    };
    event.set(eventValue);
    component.modalMode.set(ModalMode.modify);
    await fixture.whenStable();

    await component.ngOnInit();

    expect(postForm.title().value()).toBe(eventValue.title);
    expect(postForm.content().value()).toBe(eventValue.content);
    expect(postForm.imageUrl().value()).toBe(eventValue.imageUrl);
    expect(postForm.imageAltText().value()).toBe(eventValue.imageAltText);
    expect(postForm.eventStartDate().value()).toBe(Date.parse(eventValue.eventStartDate));
    expect(postForm.eventEndDate().value()).toBe(Date.parse(eventValue.eventEndDate));
    expect(postForm.publicationDate().value()).toBe(Date.parse(eventValue.publicationDate!));
    expect(postForm.tags().value()).toEqual(eventValue.tags.map((tag) => tag.id));
  });

  it("should not call OrganizerEventService when form is invalid", async () => {
    await component.handleDraft();
    expect(organizerEventService.postDraft).not.toHaveBeenCalled();
    expect(organizerEventService.updateDraft).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
  });

  it("should call OrganizerEventService.postDraft() when form is valid and publication is null", async () => {
    organizerEventService.postDraft.mockReturnValue(Promise.resolve({ id: "1" }));

    setValidForm();

    await component.handleDraft();
    expect(organizerEventService.postDraft).toHaveBeenCalled();
    expect(organizerEventService.updateDraft).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should have been called").toBe(1);
  });

  it("should call OrganizerEventService.updateDraft() when form is valid and event is not null", async () => {
    organizerEventService.updateDraft.mockReturnValue(Promise.resolve({ id: "1" }));
    event.set({
      id: "1",
      eventEndDate: "",
      eventStartDate: "",
      publicationDate: null,
      content: "",
      imageAltText: "",
      imageUrl: "",
      state: EventState.OnHold,
      tags: [],
      title: "",
      organizer: null,
    });
    await fixture.whenStable();

    setValidForm();

    await component.handleDraft();
    expect(organizerEventService.postDraft).not.toHaveBeenCalled();
    expect(organizerEventService.updateDraft).toHaveBeenCalled();
    expect(closedCount(), "closed event should have been called").toBe(1);
  });

  it("should call OrganizerEventService.postDraft() and handle generic error when form is valid and publication is null", async () => {
    organizerEventService.postDraft.mockReturnValue(
      Promise.reject(new Error("Some error occurred")),
    );
    setValidForm();

    await component.handleDraft();
    expect(organizerEventService.postDraft).toHaveBeenCalled();
    expect(organizerEventService.updateDraft).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(postForm().errors(), "form should have errors").length(1);
    const error = postForm().errors()![0];
    expect(error.kind, "error kind should be 'serverError'").toBe("serverError");
    expect(error.message, "error message should be 'post.modal.post-error-toast-message'").toBe(
      "post.modal.post-error-toast-message",
    );
  });

  it("should call OrganizerEventService.updateDraft() and handle generic error when form is valid and event is not null", async () => {
    event.set({
      id: "1",
      eventEndDate: "",
      eventStartDate: "",
      content: "",
      imageAltText: "",
      imageUrl: "",
      publicationDate: null,
      state: EventState.OnHold,
      tags: [],
      title: "",
      organizer: null,
    });
    setValidForm();
    await fixture.whenStable();
    organizerEventService.updateDraft.mockReturnValue(
      Promise.reject(new Error("Some error occurred")),
    );

    await component.handleDraft();
    expect(organizerEventService.postDraft).not.toHaveBeenCalled();
    expect(organizerEventService.updateDraft).toHaveBeenCalled();
    expect(organizerEventService.updateDraft).toHaveBeenCalledTimes(1);
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(postForm().errors(), "form should have errors").length(1);
    const error = postForm().errors()![0];
    expect(error.kind, "error kind should be 'serverError'").toBe("serverError");
    expect(error.message, "error message should be 'post.modal.post-error-toast-message'").toBe(
      "post.modal.post-error-toast-message",
    );
  });

  it("should call OrganizerEventService.postDraft() and throw 'BAD_PARAM_EVENT_Tags' error when form is valid and publication is null", async () => {
    organizerEventService.postDraft.mockReturnValue(
      Promise.reject(new Error("BAD_PARAM_EVENT_Tags")),
    );
    setValidForm();

    await component.handleDraft();
    expect(organizerEventService.postDraft).toHaveBeenCalled();
    expect(organizerEventService.updateDraft).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(postForm().errors(), "form should not have error").length(0);
    expect(postForm.tags().errors(), "tags field should have errors").length(1);
    const error = postForm.tags().errors()![0];
    expect(error.kind, "error kind should be 'maxLength'").toBe("maxLength");
    expect(error.message, "error message should be 'post.modal.tooManyTagsError'").toBe(
      "post.modal.tooManyTagsError",
    );
  });

  it("should call OrganizerEventService.postDraft() and throw 'BAD_PARAM_EVENT_image' error when form is valid and publication is null", async () => {
    organizerEventService.postDraft.mockReturnValue(
      Promise.reject(new Error("BAD_PARAM_EVENT_image")),
    );
    setValidForm();

    await component.handleDraft();
    expect(organizerEventService.postDraft).toHaveBeenCalled();
    expect(organizerEventService.updateDraft).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(postForm().errors(), "form should not have error").length(0);
    expect(cropForm.image().errors(), "image field should have errors").length(1);
    expect(cropForm.imageUrl().errors(), "imageUrl field should have errors").length(1);
    const error = cropForm.image().errors()![0];
    expect(error.kind, "error kind should be 'required'").toBe("required");
    expect(error.message, "error message should be 'post.modal.image-required-error'").toBe(
      "post.modal.image-required-error",
    );
  });

  it("should call OrganizerEventService.updateDraft() and handle specific error when form is valid, publication is not null and modalMode is edit", async () => {
    modalMode.set(ModalMode.modify);
    event.set({
      id: "1",
      eventEndDate: "",
      eventStartDate: "",
      content: "",
      imageAltText: "",
      imageUrl: "",
      publicationDate: null,
      state: EventState.OnHold,
      tags: [],
      title: "",
      organizer: null,
    });
    setValidForm();
    await fixture.whenStable();
    organizerEventService.updateDraft.mockReturnValue(
      Promise.reject(new Error("BAD_PARAM_EVENT_image")),
    );

    await component.handleDraft();

    expect(organizerEventService.postDraft).not.toHaveBeenCalled();
    expect(organizerEventService.updateDraft).toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(postForm().errors(), "form should not have error").length(0);
    expect(cropForm.image().errors(), "image field should have errors").length(1);
    const error = cropForm.image().errors()[0];
    expect(error.kind, "error kind should be 'required'").toBe("required");
    expect(error.message, "error message should be 'post.modal.image-required-error'").toBe(
      "post.modal.image-required-error",
    );
  });

  it("should not call OrganizerEventService.deletePost() when deleteConfirmationForm is invalid", async () => {
    modalMode.set(ModalMode.delete);
    event.set({
      id: "1",
      title: "Test Title",
      content: "",
      imageAltText: "",
      imageUrl: "",
      publicationDate: null,
      eventStartDate: "",
      eventEndDate: "",
      state: EventState.OnHold,
      tags: [],
      organizer: null,
    });
    deleteForm().value.set("Wrong Title");

    await component.handleDelete();

    expect(organizerEventService.deleteEvent).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
  });

  it("should not call OrganizerEventService.deletePost() when event is null", async () => {
    modalMode.set(ModalMode.delete);
    event.set(null);
    component.deleteConfirmationForm().value.set("");

    await component.handleDelete();

    expect(organizerEventService.deleteEvent).not.toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
  });

  it("should call OrganizerEventService.deletePost() when deleteConfirmationForm is valid", async () => {
    modalMode.set(ModalMode.delete);
    event.set({
      id: "1",
      title: "Test Title",
      content: "",
      imageAltText: "",
      imageUrl: "",
      publicationDate: null,
      eventStartDate: "",
      eventEndDate: "",
      state: EventState.OnHold,
      tags: [],
      organizer: null,
    });
    deleteForm().value.set("Test Title");
    await fixture.whenStable();

    await component.handleDelete();

    expect(organizerEventService.deleteEvent).toHaveBeenCalled();
    expect(closedCount(), "closed event should have been called").toBe(1);
  });

  it("should call OrganizerEventService.deletePost() and handle generic error when deleteConfirmationForm is valid", async () => {
    modalMode.set(ModalMode.delete);
    event.set({
      id: "1",
      title: "Test Title",
      content: "",
      imageAltText: "",
      imageUrl: "",
      publicationDate: null,
      eventStartDate: "",
      eventEndDate: "",
      state: EventState.OnHold,
      tags: [],
      organizer: null,
    });
    deleteForm().value.set("Test Title");
    organizerEventService.deleteEvent.mockRejectedValue(new Error("Some error occurred"));
    await fixture.whenStable();

    await component.handleDelete();

    expect(organizerEventService.deleteEvent).toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(deleteForm().errors(), "form should have errors").length(1);
    const error = deleteForm().errors()![0];
    expect(error.kind, "error kind should be 'serverError'").toBe("serverError");
    expect(error.message, "error message should be undefined").toBeUndefined();
  });

  it("should call OrganizerEventService.deletePost() and handle specific error when deleteConfirmationForm is valid", async () => {
    modalMode.set(ModalMode.delete);
    event.set({
      id: "1",
      title: "Test Title",
      content: "",
      imageAltText: "",
      imageUrl: "",
      publicationDate: null,
      eventStartDate: "",
      eventEndDate: "",
      state: EventState.OnHold,
      tags: [],
      organizer: null,
    });
    deleteForm().value.set("Test Title");
    organizerEventService.deleteEvent.mockRejectedValue(new Error("Unable"));
    await fixture.whenStable();

    await component.handleDelete();

    expect(organizerEventService.deleteEvent).toHaveBeenCalled();
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(deleteForm().errors(), "form should have errors").length(1);
    const error = deleteForm().errors()![0];
    expect(error.kind, "error kind should be 'unable'").toBe("unable");
    expect(error.message, "error message should be undefined").toBeUndefined();
  });

  it("should display imageUrl as the former imageUrl when cropImageForm.imageUrl is null", async () => {
    postForm.imageUrl().value.set("http://example.com/former-image.jpg");
    component.cropImageForm.imageUrl().value.set(null);

    await fixture.whenStable();

    expect(component.imageUrl()).toBe("http://example.com/former-image.jpg");
    expect(component.imageUrlDefined()).toBe(true);
  });

  it("should display imageUrl as the cropImageForm.imageUrl when cropImageForm.imageUrl is not null", async () => {
    postForm.imageUrl().value.set("http://example.com/former-image.jpg");
    component.cropImageForm.imageUrl().value.set("http://example.com/cropped-image.jpg");

    await fixture.whenStable();

    expect(component.imageUrl()).toBe("http://example.com/cropped-image.jpg");
    expect(component.imageUrlDefined()).toBe(true);
  });

  it("should assign cropImageForm when cropImage is called", async () => {
    event.set(null);
    component.cropImageForm.image().value.set(new File([""], "image.jpg", { type: "image/jpeg" }));
    component.cropImageForm.imageUrl().value.set("http://example.com/image.jpg");
    const formerImageUrl = "http://example.com/former-image.png";
    postForm.imageUrl().value.set(formerImageUrl);

    const imageCroppedEvent: ImageCroppedEvent = {
      base64: "base64string",
      blob: new Blob(["cropped image"], { type: "image/png" }),
      width: 100,
      height: 100,
      cropperPosition: { x1: 0, y1: 0, x2: 100, y2: 100 },
      imagePosition: { x1: 0, y1: 0, x2: 100, y2: 100 },
      objectUrl: "http://example.com/cropped-image.png",
    };
    await fixture.whenStable();

    component.cropImage(imageCroppedEvent);

    expect(cropForm.croppedImage().value()).toBe(imageCroppedEvent.blob);
    expect(cropForm.imageUrl().value()).toBe(imageCroppedEvent.objectUrl);
    expect(postForm.imageUrl().value()).toBe(formerImageUrl);
  });

  it("should not assign imageUrl when selectFile is called", async () => {
    const file = new File([""], "image.jpg", { type: "image/jpeg" });
    const event = { target: { files: [file] } } as unknown as Event;
    await fixture.whenStable();

    component.fileSelected(event);

    expect(cropForm.image().value()).toBe(file);
    expect(cropForm.imageUrl().value()).toBe("");
    expect(component.imageUrl()).toBe("");
    expect(component.cropMenuOpened()).toBe(true);
  });

  it("should not call ApprovalService.setApprovalEventStatus() when status is not 'Moderator'", async () => {
    modalMode.set(ModalMode.modify);
    event.set(approvalEvent);
    component.showRefusalForm.set(true);
    await fixture.whenStable();

    component.handleApproval();

    expect(approvalService.setApprovalEventStatus).not.toHaveBeenCalled();
  });

  it("should reset refusal form when resetRefusalForm() is called", async () => {
    component.statusForm().value.set("Some refusal reason");
    component.showRefusalForm.set(true);
    await fixture.whenStable();

    component.resetRefusalForm();

    expect(component.statusForm().value()).toBe("");
    expect(component.showRefusalForm()).toBe(false);
    expect(approvalService.setApprovalEventStatus).not.toHaveBeenCalled();
  });

  it("should call ApprovalService.setApprovalEventStatus() when status is 'Moderator' and is refusing the post", async () => {
    modalMode.set(ModalMode.moderator);
    event.set(approvalEvent);

    component.showRefusalForm.set(true);
    component.statusForm().value.set("Some refusal reason");
    await fixture.whenStable();

    await component.handleRefusal();

    expect(approvalService.setApprovalEventStatus).toHaveBeenCalledWith(
      "1",
      EventState.Denied,
      "Some refusal reason",
    );
    expect(closedCount(), "closed event should have been called").toBe(1);
  });

  it("should call ApprovalService.setApprovalEventStatus() when status is 'Moderator' and is approving the post", async () => {
    modalMode.set(ModalMode.moderator);
    event.set(approvalEvent);
    component.showRefusalForm.set(false);
    component.statusForm().value.set("");
    await fixture.whenStable();
    expect(component.statusForm().valid()).toBe(true);

    await component.handleApproval();

    expect(approvalService.setApprovalEventStatus).toHaveBeenCalledWith(
      "1",
      EventState.Approved,
      "",
    );
    expect(closedCount(), "closed event should have been called").toBe(1);
  });

  it("should call ApprovalService.setApprovalEventStatus() as approval without message when selecting refusal, then reset and approve", async () => {
    modalMode.set(ModalMode.moderator);
    event.set(approvalEvent);
    component.showRefusalForm.set(true);
    component.statusForm().value.set("Some refusal reason");
    await fixture.whenStable();

    component.resetRefusalForm();

    expect(component.statusForm().value()).toBe("");
    expect(component.showRefusalForm()).toBe(false);
    expect(component.statusForm().valid()).toBe(true);
    await fixture.whenStable();

    await component.handleApproval();

    expect(approvalService.setApprovalEventStatus).toHaveBeenCalledWith(
      "1",
      EventState.Approved,
      "",
    );
    expect(closedCount(), "closed event should have been called").toBe(1);
  });

  it("should call ApprovalService.setApprovalEventStatus() and handle generic error when status is 'Moderator' and is approving the post", async () => {
    modalMode.set(ModalMode.moderator);
    approvalService.setApprovalEventStatus.mockRejectedValue(new Error("Some error occurred"));
    event.set(approvalEvent);
    component.showRefusalForm.set(false);
    component.statusForm().value.set("");
    await fixture.whenStable();
    expect(component.statusForm().valid()).toBe(true);

    await component.handleApproval();

    expect(approvalService.setApprovalEventStatus).toHaveBeenCalledWith(
      "1",
      EventState.Approved,
      "",
    );
    expect(closedCount(), "closed event should not have been called").toBe(0);
    expect(component.statusForm().errors(), "form should have errors").length(1);
    const error = component.statusForm().errors()![0];
    expect(error.kind, "error kind should be 'serverError'").toBe("serverError");
    expect(error.message, "error message should be 'approval.modal.error-toast-message'").toBe(
      "approval.modal.error-toast-message",
    );
  });
});
