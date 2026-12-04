import {
  Component,
  computed,
  effect,
  inject,
  Input,
  linkedSignal,
  OnInit,
  signal,
} from "@angular/core";
import { TranslocoDirective} from "@jsverse/transloco";
import { disabled, form, FormField } from "@angular/forms/signals";
import { LoadingSpinner } from "@components/loading-spinner/loading-spinner";
import { InputWrapper } from "@components/input-wrapper/input-wrapper";
import { LangSwitcher } from "@components/lang-switcher/lang-switcher";
import { ThemeSwitcher } from "@components/theme-switcher/theme-switcher";
import { UserUpdateDTO } from "@models/userUpdateDTO.interface";
import { UserService } from "@services/userService/user.service";


type SettingsFormModel = Required<UserUpdateDTO>;

@Component({
  selector: "app-settings",
  imports: [
    LoadingSpinner,
    TranslocoDirective,
    InputWrapper,
    FormField,
    LangSwitcher,
    ThemeSwitcher,
  ],
  templateUrl: "./settings.html",
})
export class Settings {
  private readonly userService = inject(UserService);

  readonly currentAvatarUrl = computed(() => {
    if (this.avatarLoadFailed()) return null;
    const url = this.userService.userInfo()?.avatarUrl;
    return url || null;
  });

  private readonly savedSettings = linkedSignal<SettingsFormModel>(() => {
    const user = this.userService.userInfo();
    console.log(user);
    return {
      id: user?.id ?? "",
      name: (user?.profileDescription || user?.name) ?? "",
      email: user?.email ?? "",
      organization: user?.organization ?? "",
      activityAreaId: user?.activityArea?.id ?? "",
      fieldsOfInterests: user?.fieldsOfInterests ?? [],
      hasLoggedIn: user?.hasLoggedIn ?? true,
      profileDescription: user?.profileDescription ?? "",
      facebookLink: user?.facebookLink ?? "",
      instagramLink: user?.instagramLink ?? "",
      tikTokLink: user?.tikTokLink ?? "",
      xLink: user?.xLink ?? "",
      discordLink: user?.discordLink ?? "",
      linkedInLink: user?.linkedInLink ?? "",
      redditLink: user?.redditLink ?? "",
      webSiteLink: user?.webSiteLink ?? "",
    };
  });

  readonly profileModel = linkedSignal<SettingsFormModel>(() => ({
    ...this.savedSettings(),
  }));

  readonly settingsForm = form(this.profileModel, (path) => {
    disabled(path.email);
    disabled(path.name);
  });

  readonly avatarPreview = signal<string | null>(null);
  readonly isUploadingAvatar = signal(false);

  readonly isSaving = signal(false);
  readonly saveSuccess = signal(false);
  readonly saveError = signal(false);

  readonly pendingAvatarFile = signal<File | null>(null);
  readonly isDraggingOver = signal(false);
  readonly avatarLoadFailed = signal(false);

  readonly hasChanges = computed(() => {
    const curr = this.profileModel();
    const saved = this.savedSettings();
    return (
      this.pendingAvatarFile() !== null ||
      curr.organization !== saved.organization ||
      curr.profileDescription !== saved.profileDescription ||
      curr.facebookLink !== saved.facebookLink ||
      curr.instagramLink !== saved.instagramLink ||
      curr.tikTokLink !== saved.tikTokLink ||
      curr.xLink !== saved.xLink ||
      curr.discordLink !== saved.discordLink ||
      curr.linkedInLink !== saved.linkedInLink ||
      curr.redditLink !== saved.redditLink ||
      curr.webSiteLink !== saved.webSiteLink
    );
  });

  handleAvatarFile(file: File | undefined): void {
    if (!file || !file.type.startsWith("image/")) return;
    this.avatarLoadFailed.set(false);
    this.pendingAvatarFile.set(file);
    this.avatarPreview.set(URL.createObjectURL(file));
  }
  async onAvatarSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.handleAvatarFile(input.files?.[0]);
  }
  onAvatarError(): void {
    this.avatarLoadFailed.set(true);
  }
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingOver.set(true);
  }
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingOver.set(false);
    this.handleAvatarFile(event.dataTransfer?.files?.[0]);
  }
  resetForm(): void {
    this.pendingAvatarFile.set(null);
    this.avatarPreview.set(null);
    this.profileModel.set({ ...this.savedSettings() });
    this.saveSuccess.set(false);
    this.saveError.set(false);
  }

  async saveSettings(event: Event): Promise<void> {
    event.preventDefault();

    if (!this.hasChanges() || this.isSaving() || this.settingsForm().invalid()) {
      return;
    }

    this.isSaving.set(true);
    this.saveSuccess.set(false);
    this.saveError.set(false);

    try {
      const file = this.pendingAvatarFile();
      if (file) {
        // await this.userService.updateAvatar(file);
        this.pendingAvatarFile.set(null);
      }

      // await this.userService.updateUserInfo(this.profileModel());
      this.saveSuccess.set(true);
      this.saveSuccess.set(true);
    } catch {
      this.saveError.set(true);
    } finally {
      this.isSaving.set(false);
    }
  }
}
