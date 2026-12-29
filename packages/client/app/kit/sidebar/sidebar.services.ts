import * as z from "zod";
import type { LoaderFunctionArgs } from "react-router";
import { PreferenceCookie } from "~/kit/utils/preference-cookie.utils";

const SidebarStateSchema = z.strictObject({
  // expanded or collapsed, named like the prop of shadcn
  open: z.boolean().default(true),
});
export type SidebarState = z.infer<typeof SidebarStateSchema>;

export const DEFAULT_SIDEBAR_STATE: SidebarState = { open: true };

export const initSidebarState = async (args: LoaderFunctionArgs): Promise<SidebarState> =>
  (await sidebarCookie.read(args)) ?? DEFAULT_SIDEBAR_STATE;

const sidebarCookie = PreferenceCookie.create({
  name: "nullish-sidebar",
  schema: SidebarStateSchema,
});

export const saveSidebarState = async ({ sidebarState }: { sidebarState: SidebarState }) => {
  await sidebarCookie.save(sidebarState);
};
