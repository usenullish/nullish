import { DbUserContext } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { envAppUrl } from "@usenullish/nullish-env";
import { type PostgresDbInstance, TRIAL_REMINDER_DAYS } from "@usenullish/nullish-schema/db";
import { type Jobs, MailJobType } from "@usenullish/nullish-schema/jobs";
import { MailType, type SendMail } from "@usenullish/nullish-schema/mail";
import { SUBSCRIPTION_PLANS_PATH } from "@usenullish/nullish-schema/server";
import { getTrialingSubscription } from "./_helpers/subscription-trial-reminder";

export type MailsWorkerOutcome =
  | { type: "executed" }
  | { type: "skipped" }
  | { type: "postponed"; delay: number };

export class MailsWorker extends DbUserContext {
  readonly #payload: Jobs["Mails"]["Payload"];
  readonly #mail: SendMail;

  private constructor({
    db,
    payload,
    mail,
  }: {
    db: PostgresDbInstance;
    payload: Jobs["Mails"]["Payload"];
    mail: SendMail;
  }) {
    super({ db, userId: payload.userId });

    this.#payload = payload;
    this.#mail = mail;
  }

  static create(args: {
    db: PostgresDbInstance;
    payload: Jobs["Mails"]["Payload"];
    mail: SendMail;
  }): MailsWorker {
    return new this(args);
  }

  run(): Promise<Result<MailsWorkerOutcome>> {
    return tryCatch(async () => {
      switch (this.#payload.type) {
        case MailJobType.SubscriptionTrialReminder:
          return await this.#subscriptionTrialReminder({ payload: this.#payload });
      }
    });
  }

  async #subscriptionTrialReminder({
    payload: { organizationId, userId, lang },
  }: {
    payload: Jobs["Mails"]["SubscriptionTrialReminderPayload"];
  }): Promise<MailsWorkerOutcome> {
    // The worker proceed by trying the find a subscription that is still trialing. If there is one, which
    // mean the user did not subscribed the org to a plan, it sends a reminder per email (given that a trial
    // least few days). If there is no such subscription - user deleted the org or indeed subscribed to a plan -
    // then it skips and just return.
    const trialData = await this._withAuth(
      async (tx) =>
        await getTrialingSubscription({
          tx,
          organizationId,
          userId,
        }),
    );

    if (isNullish(trialData)) {
      return { type: "skipped" };
    }

    const {
      member: { email },
      ...rest
    } = trialData;

    // The end of the trial can be extended after the reminder was scheduled. The reminder then waits
    // until a few days before the new end.
    const {
      subscription: { periodEnd },
    } = rest;

    const DAY_MS = 24 * 60 * 60 * 1000;

    const reminderAt = periodEnd.getTime() - TRIAL_REMINDER_DAYS * DAY_MS;
    const delay = reminderAt - Date.now();

    if (delay > 0) {
      return { type: "postponed", delay };
    }

    await this.#mail.send({
      type: MailType.SUBSCRIPTION_TRIAL_REMINDER,
      to: email,
      lang,
      ...rest,
      url: `${envAppUrl()}/orgs/${organizationId}${SUBSCRIPTION_PLANS_PATH}`,
    });

    return { type: "executed" };
  }
}
