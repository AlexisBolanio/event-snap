// DEPRECATED: This controller has been replaced with AuthContext in src/context/AuthContext.js
// Please use the useAuth() hook instead of this controller.

export const useAuthController = () => {
  throw new Error(
    "useAuthController is deprecated. Use useAuth() from AuthContext instead."
  );
};
