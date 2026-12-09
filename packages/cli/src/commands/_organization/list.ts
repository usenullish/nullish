import { ListOrganizationsService } from "@usenullish/nullish-admin/organizations";
import { withDbContext } from "../../db";
import { exit } from "../../utils/exit";

export const organizationList = async (_args?: string[]) => {
  await withDbContext(async (dbContext) => {
    const result = await ListOrganizationsService.create({
      db: dbContext.connection,
    }).list();

    if (result.status === "error") {
      exit({
        msg: "Cannot list the organizations.",
        err: result.err,
      });
    }

    console.table(result.result);
  });
};
