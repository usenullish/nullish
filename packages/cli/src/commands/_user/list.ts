import { withDbContext } from "../../db";
import { UsersService } from "@usenullish/nullish-admin/users";
import { hasArgs } from "../../utils/args";
import { exit } from "../../utils/exit";

export const userList = async (args?: string[]) => {
  const withOrganizations = hasArgs({ args, options: ["--organizations"] });

  await withDbContext(async (dbContext) => {
    const service = UsersService.create({ db: dbContext.connection });

    const usersResult = withOrganizations
      ? await service.listWithOrganizations()
      : await service.list();

    if (usersResult.status === "error") {
      exit({
        msg: "Cannot list the users.",
        err: usersResult.err,
      });
    }

    console.table(usersResult.result);
  });
};
