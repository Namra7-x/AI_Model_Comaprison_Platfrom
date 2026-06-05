const Footer = () => {
  return (
    <footer className="mt-5 border-t border-[#e6e5e0] bg-[#f7f7f4]">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 md:px-16">
        <div className="flex flex-col items-center gap-6 md:flex-row md:items-center md:justify-between">
          <div className="text-center text-sm text-[#5a5852] md:text-left">
            &copy; 2024 ModelScope AI. Intellectual Precision in Model Discovery.
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:gap-x-6">
            {["Documentation", "API Status", "Privacy Policy", "Terms of Service", "Contact"].map((link) => (
              <a key={link} className="cursor-pointer text-sm text-[#5a5852] transition-colors hover:text-[#26251e] whitespace-nowrap">
                {link}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
