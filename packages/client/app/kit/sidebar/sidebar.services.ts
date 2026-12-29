import * as z from "zod";
import { createCookie, type LoaderFunctionArgs } from "react-router";

const SidebarStateSchema = z.strictObject({
  // expanded or collapsed, named like the prop of shadcn
  open: z.boolean().default(true),
});
export type SidebarState = z.infer<typeof SidebarStateSchema>;

export const DEFAULT_SIDEBAR_STATE: SidebarState = { open: true };

export const initSidebarState = async ({ request }: LoaderFunctionArgs): Promise<SidebarState> => {
  const cookieHeader = request.headers.get("Cookie");
  const cookie = await sidebarCookie.parse(cookieHeader);

  const { success, data } = SidebarStateSchema.safeParse(cookie);
  return success ? data : DEFAULT_SIDEBAR_STATE;
};

const sidebarCookie = createCookie("nullish-sidebar", {
  maxAge: 31_536_000, // a year
  path: "/",
  sameSite: "lax",
  secure: import.meta.env.PROD,
});

export const saveSidebarState = async ({ sidebarState }: { sidebarState: SidebarState }) => {
  document.cookie = await sidebarCookie.serialize(sidebarState);
};
