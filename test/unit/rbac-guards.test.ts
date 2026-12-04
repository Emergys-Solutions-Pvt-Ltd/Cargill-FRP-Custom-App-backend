import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deleteUsersService, editUserService } from "../../src/modules/rbac/rbac.service.js";

/**
 * An admin can't lock themselves out. These limits are checked before the database, so the tests
 * run without one. The rules checked under row locks (caller still a sysadmin, last sysadmin) are
 * in rbac.model.ts.
 */
const caller = { callerUserId: "7", updatedBy: "Admin.One@cargill.com" };

describe("admin self-service limits", () => {
  it("an admin can't demote themselves", async () => {
    assert.deepEqual(await editUserService({ userId: 7, roleCode: "user", ...caller }), {
      error: "CANNOT_CHANGE_OWN_ROLE",
    });
  });

  it("an admin can't change their own email", async () => {
    assert.deepEqual(
      await editUserService({ userId: 7, email: "someone.else@cargill.com", ...caller }),
      { error: "CANNOT_CHANGE_OWN_EMAIL" },
    );
  });

  it("an admin can't delete themselves", async () => {
    assert.deepEqual(await deleteUsersService([3, 7], "7"), { error: "CANNOT_DELETE_SELF" });
  });
});
