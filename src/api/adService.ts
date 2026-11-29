import api from "./client";
import API_BASE_URL from "./config";
export interface Ad {
  _id: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: "image" | "video";
  link?: string;
  linkUrl?: string;
  title?: string;
  isActive: boolean;
  views?: number;
  clicks?: number;
  order?: number;
}

export const adService = {
  getActiveAds: async (): Promise<{ success: boolean; data: Ad[] }> => {
    try {
      const response = await api.get<{ success: boolean; data: Ad[] }>("/ads");
      return response.data;
    } catch (error) {
      console.error("Error fetching active ads:", error);
      throw error;
    }
  },
  recordView: async (id: string): Promise<void> => {
    try {
      await fetch(`${API_BASE_URL}/ads/${encodeURIComponent(id)}/view`, {
        method: "POST",
        credentials: "include",
        keepalive: true,
      });
    } catch {
      // non-blocking
    }
  },
  recordClick: async (id: string): Promise<void> => {
    try {
      await fetch(`${API_BASE_URL}/ads/${encodeURIComponent(id)}/click`, {
        method: "POST",
        credentials: "include",
        keepalive: true,
      });
    } catch {
      // non-blocking
    }
  },
};

export default adService;
