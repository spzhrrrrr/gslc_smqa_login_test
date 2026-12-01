import { Builder, By, until, WebDriver } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome";
import fs from "node:fs/promises";
import path from "node:path";

const TARGET_URL = "https://www.saucedemo.com/";
const USERNAME = "standard_user";
const PASSWORD = "secret_sauce";
const WAIT_SECONDS = 15;
const EVIDENCE_DIR = path.resolve("evidence");
const BROWSER_SCREENSHOT = path.join(EVIDENCE_DIR, "browser_after_test.png");

async function main(): Promise<void> {
  let driver: WebDriver | undefined;
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });

  try {
    console.log("[1/5] Opening SauceDemo...");
    const options = new chrome.Options();
    // Keep Chrome visible so the browser test can be observed and captured.
    driver = await new Builder()
      .forBrowser("chrome")
      .setChromeOptions(options)
      .build();

    await driver.manage().window().setRect({ width: 1365, height: 900, x: 0, y: 0 });
    await driver.get(TARGET_URL);

    console.log("[2/5] Entering demo credentials...");
    const usernameField = await driver.wait(
      until.elementLocated(By.id("user-name")), WAIT_SECONDS * 1000
    );
    await driver.wait(until.elementIsVisible(usernameField), WAIT_SECONDS * 1000);
    const passwordField = await driver.findElement(By.id("password"));
    await usernameField.sendKeys(USERNAME);
    await passwordField.sendKeys(PASSWORD);

    console.log("[3/5] Clicking the Login button...");
    await driver.findElement(By.id("login-button")).click();

    console.log("[4/5] Verifying successful login...");
    await driver.wait(until.urlContains("/inventory.html"), WAIT_SECONDS * 1000);
    const inventoryContainer = await driver.wait(
      until.elementLocated(By.id("inventory_container")), WAIT_SECONDS * 1000
    );
    await driver.wait(until.elementIsVisible(inventoryContainer), WAIT_SECONDS * 1000);

    const currentUrl = await driver.getCurrentUrl();
    if (!currentUrl.includes("/inventory.html")) {
      throw new Error(`Unexpected URL after login: ${currentUrl}`);
    }
    if (!(await inventoryContainer.isDisplayed())) {
      throw new Error("Inventory container is not visible.");
    }

    console.log("[5/5] Saving browser evidence...");
    const screenshot = await driver.takeScreenshot();
    await fs.writeFile(BROWSER_SCREENSHOT, screenshot, "base64");

    console.log("\nTEST RESULT: PASS");
    console.log(`Verified URL: ${currentUrl}`);
    console.log(`Browser screenshot: ${BROWSER_SCREENSHOT}`);
    console.log("Assertion: inventory page URL and inventory container are visible.");
  } catch (error) {
    console.error("\nTEST RESULT: FAIL");
    console.error(error);
    if (driver) {
      try {
        const failureScreenshot = await driver.takeScreenshot();
        await fs.writeFile(path.join(EVIDENCE_DIR, "browser_on_failure.png"), failureScreenshot, "base64");
        console.error("Failure screenshot saved in evidence/browser_on_failure.png");
      } catch (screenshotError) {
        console.error("Could not save failure screenshot:", screenshotError);
      }
    }
    process.exitCode = 1;
  } finally {
    if (driver) await driver.quit();
  }
}

main().catch((error: unknown) => {
  console.error("Unhandled test error:", error);
  process.exitCode = 1;
});
