import { type To, useLocation, useNavigate } from "react-router";

export const useNavigateBack = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return async ({ fallback }: { fallback: To }) => {
    await (location.key === "default" ? navigate(fallback) : navigate(-1));
  };
};
