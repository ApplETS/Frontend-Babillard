import { Injectable, signal } from "@angular/core";
import { UserResponseDTO } from "@models/userResponseDTO.interface";
import { ApiService } from "@services/apiService/api.service";
import { UserUpdateDTO } from "@models/userUpdateDTO.interface";

@Injectable({
  providedIn: "root",
})
export class UserService extends ApiService {
  protected override apiController: string = "me";
  public userInfo = signal<UserResponseDTO | undefined>(undefined);

  public async getUserInfo() {
    try {
      const res = await this.get<{ data: UserResponseDTO; error: string }>(this.getActionUrl(""));
      console.log("Profil récupéré du backend:", res.data);
      this.userInfo.set(res.data);
      return res.data;
    } catch (error) {
      console.error("auth.service.ts: Erreur lors de la récupération du profil:", error);
      throw error;
    }
  }
  public async updateUserInfo(dto: UserUpdateDTO) {
    try {
      const payload = {
        id: dto.id,
        email: dto.email,
        organization: dto.organization,
        activityAreaId: dto.activityAreaId || null,
        hasLoggedIn: dto.hasLoggedIn,
        profileDescription: dto.profileDescription,
        facebookLink: dto.facebookLink,
        instagramLink: dto.instagramLink,
        tikTokLink: dto.tikTokLink,
        xLink: dto.xLink,
        discordLink: dto.discordLink,
        linkedInLink: dto.linkedInLink,
        redditLink: dto.redditLink,
        webSiteLink: dto.webSiteLink,
      };
      const res = await this.patch<{ data?: UserResponseDTO; error?: string }>(
        this.getActionUrl(""),
        payload,
      );
      if (res?.data) {
        this.userInfo.set(res.data);
      } else {
        await this.getUserInfo();
      }
      return res?.data;
    } catch (error) {
      console.error("user.service.ts: Erreur lors de la mise à jour du profil:", error);
      throw error;
    }
  }
  public async updateAvatar(avatarFile: File) {
    try {
      const res = await this.patchMultipartForm<{ data?: string; error?: string }>(
        this.getActionUrl("avatar"),
        { avatarFile },
      );
      if (res?.data) {
        this.userInfo.update((current) =>
          current ? { ...current, avatarUrl: res.data! } : current,
        );
      } else {
        await this.getUserInfo();
      }
      return res?.data;
    } catch (error) {
      console.error("user.service.ts: Erreur lors de la mise à jour de l'avatar:", error);
      throw error;
    }
  }
}
