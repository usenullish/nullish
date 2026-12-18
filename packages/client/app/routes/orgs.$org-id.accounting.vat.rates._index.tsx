import type { Route } from "./+types/orgs.$org-id.accounting.vat.rates._index";
import { VatRatesServer } from "~/context/server/vat+rates.server";
import { Pagination } from "~/components/core/pagination";
import { VatRatesTable } from "~/components/settings/vat/rates/list/vat-rates-table";
import { VatRatesToolbar } from "~/components/settings/vat/rates/list/vat-rates-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await VatRatesServer.create().listVatRates(args);
};

const OrganizationVatRatesPage = ({ loaderData }: Route.ComponentProps) => {
  const rates = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <VatRatesToolbar />

      <VatRatesTable rates={rates} />

      <Pagination count={rates.length} />
    </div>
  );
};

export default OrganizationVatRatesPage;
