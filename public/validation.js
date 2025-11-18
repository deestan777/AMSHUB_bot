const forms = document.querySelectorAll("#form")

let clientIp = null
let fbp = null
let fbc = null

// Отримання Facebook Pixel cookies
function getFacebookCookies() {
  const cookies = document.cookie.split(';')
  cookies.forEach(cookie => {
    const [name, value] = cookie.trim().split('=')
    if (name === '_fbp') fbp = value
    if (name === '_fbc') fbc = value
  })
}

getFacebookCookies()

// Відслідковуємо PageView при завантаженні
function trackPageView() {
  const urlParams = new URLSearchParams(window.location.search)
  const pixelId = urlParams.get('pixel') || urlParams.get('pixel_id')
  const clickId = urlParams.get('clickid') || urlParams.get('click_id')
  const eventName = urlParams.get('event_name') || 'PageView'
  
  if (pixelId) {
    const pageViewParams = new URLSearchParams({
      pixel_id: pixelId,
      event_name: eventName,
      source_url: window.location.href,
      ...(clickId && { click_id: clickId }),
      ...(fbp && { fbp: fbp }),
      ...(fbc && { fbc: fbc })
    })
    
    if (eventName === 'ViewContent') {
      const contentName = urlParams.get('content_name') || document.title
      const contentCategory = urlParams.get('content_category') || 'product'
      const value = urlParams.get('value')
      const currency = urlParams.get('currency') || 'USD'
      
      pageViewParams.append('content_name', contentName)
      pageViewParams.append('content_category', contentCategory)
      if (value) {
        pageViewParams.append('value', value)
        pageViewParams.append('currency', currency)
      }
    }
    
    fetch(`api.php?${pageViewParams.toString()}`)
      .then(res => res.json())
      .then(data => {
        console.log(`[v0] ${eventName} event tracked:`, data)
        // Зберігаємо click_id для використання при відправці форми
        if (data.click_id) {
          sessionStorage.setItem('fb_click_id', data.click_id)
        }
      })
      .catch(err => console.warn(`[v0] ${eventName} tracking failed:`, err))
  }
}

// Відслідковуємо PageView при завантаженні
trackPageView()

fetch("https://api.ipify.org?format=json")
  .then((res) => res.json())
  .then((data) => {
    clientIp = data.ip
    console.log("Client IP detected:", clientIp)
  })
  .catch(() => {
    console.warn("Could not detect client IP")
  })

const errorHandler = (error = {}) => {
  error.input.classList.remove("correct")
  error.input.classList.add("error")
}

const errorHide = (error = {}) => {
  error.input.classList.remove("error")
  error.input.classList.add("correct")
}

const validateEmail = (email) => {
  return email.match(
    /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
  )
}

const inputValidator = (target) => {
  if (target.value.length < 2) {
    errorHandler({
      name: target.value,
      error: "Empty value",
      input: target,
    })
    return false
  } else {
    errorHide({ input: target })
    return true
  }
}

async function postData(url = "", data = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  })
  return await response.json()
}

forms.forEach((form) => {
  const fullName = form.querySelector("input[name=fullName]")
  const email = form.querySelector("input[name=email]")
  const phone = form.querySelector("input[name=phone]")

  const iti = window.intlTelInput(phone, {
    initialCountry: "auto",
    geoIpLookup: (callback) => {
      fetch("https://ipapi.co/json")
        .then((res) => res.json())
        .then((data) => callback(data.country_code))
        .catch(() => callback("de"))
    },
    nationalMode: true,
    utilsScript: "https://cdn.jsdelivr.net/npm/intl-tel-input@18.1.1/build/js/utils.js",
  })

  if (fullName) {
    fullName.oninput = (event) => {
      inputValidator(event.target)
    }
  }

  if (email) {
    email.oninput = (event) => {
      inputValidator(event.target)

      if (!validateEmail(event.target.value)) {
        errorHandler({
          name: event.target.value,
          error: "Invalid email",
          input: event.target,
        })
      } else {
        errorHide({ input: event.target })
      }
    }
  }

  phone.addEventListener("countrychange", (event) => {
    if (event.target.value) {
      if (!iti.isValidNumber()) {
        errorHandler({
          name: event.target.value,
          error: "Invalid phone",
          input: event.target,
        })
      } else {
        errorHide({ input: event.target })
      }
    }
  })

  phone.oninput = (event) => {
    inputValidator(event.target)

    event.target.value = event.target.value.replace(/[e,+,-]/g, "")

    if (event.target.value[0] != "+") {
      event.target.value = "+" + event.target.value
    }

    if (!iti.isValidNumber()) {
      errorHandler({
        name: event.target.value,
        error: "Invalid phone",
        input: event.target,
      })
    } else {
      errorHide({ input: event.target })
    }

    if (form.querySelector(".input-dialog")) {
      form.querySelector(".input-dialog").remove()
    }

    if (
      iti.getNumber().substring(0, 4) == "+380" ||
      iti.getNumber().substring(0, 4) == "+992" ||
      iti.getNumber().substring(0, 4) == "+994" ||
      iti.getNumber().substring(0, 4) == "+373" ||
      iti.getNumber().substring(0, 4) == "+374" ||
      iti.getNumber().substring(0, 2) == "+1" ||
      iti.getNumber().substring(0, 2) == "+7" ||
      iti.getNumber().substring(0, 4) == "+998" ||
      iti.getNumber().substring(0, 4) == "+976" ||
      iti.getNumber().substring(0, 4) == "+989" ||
      iti.getNumber().substring(0, 4) == "+996" ||
      iti.getNumber().substring(0, 4) == "+993" ||
      iti.getNumber().substring(0, 4) == "+375"
    ) {
      errorHandler({
        name: "phone",
        error: "Invalid phone",
        input: phone,
      })
      const para = document.createElement("p")
      para.classList.add("input-dialog")
      para.innerText = "Для завершення реєстрації введіть номер телефону країни в якій Ви знаходитесь"
      form.querySelector(".iti").append(para)
      return
    }
  }

  phone.onfocus = () => {
    if (form.querySelector(".input-dialog")) {
      form.querySelector(".input-dialog").remove()
    }
  }

  form.onsubmit = (event) => {
    event.preventDefault()

    if (fullName && !inputValidator(fullName)) {
      return
    }

    if (email && email.value && !validateEmail(email.value)) {
      errorHandler({
        name: "email",
        error: "Invalid email",
        input: email,
      })
      return
    }

    if (!iti.isValidNumber()) {
      errorHandler({
        name: "phone",
        error: "Invalid phone",
        input: phone,
      })
      form.querySelector("button[type=submit]").disabled = false
      return
    }

    if (
      iti.getNumber().substring(0, 4) == "+380" ||
      iti.getNumber().substring(0, 4) == "+992" ||
      iti.getNumber().substring(0, 4) == "+994" ||
      iti.getNumber().substring(0, 4) == "+373" ||
      iti.getNumber().substring(0, 4) == "+374" ||
      iti.getNumber().substring(0, 2) == "+1" ||
      iti.getNumber().substring(0, 2) == "+7" ||
      iti.getNumber().substring(0, 4) == "+998" ||
      iti.getNumber().substring(0, 4) == "+976" ||
      iti.getNumber().substring(0, 4) == "+989" ||
      iti.getNumber().substring(0, 4) == "+996" ||
      iti.getNumber().substring(0, 4) == "+993" ||
      iti.getNumber().substring(0, 4) == "+375"
    ) {
      errorHandler({
        name: "phone",
        error: "Invalid phone",
        input: phone,
      })
      const para = document.createElement("p")
      para.classList.add("input-dialog")
      para.innerText = "Для завершення реєстрації введіть номер телефону країни в якій Ви знаходитесь"
      form.querySelector(".iti").append(para)
      form.querySelector("button[type=submit]").disabled = false
      return
    }

    const urlParams = new URLSearchParams(window.location.search)
    form.querySelector("button[type=submit]").disabled = true

    const data = {
      fullName: fullName ? fullName.value : "",
      email: email ? email.value : "",
      phone: iti.getNumber(),
      clientIp: clientIp,
      additionalData: {
        gid: urlParams.get("gid") || null,
        sid: urlParams.get("sid") || null,
        buyer: urlParams.get("b") || null,
        k: urlParams.get("k") || null,
        clickid: sessionStorage.getItem('fb_click_id') || form.querySelector("input[name=clickid]")
          ? form.querySelector("input[name=clickid]").value
          : urlParams.get("clickid"),
        offer_id: form.querySelector("input[name=offer_id]")
          ? form.querySelector("input[name=offer_id]").value
          : urlParams.get("offer_id"),
        integration_id: form.querySelector("input[name=integration_id]")
          ? form.querySelector("input[name=integration_id]").value
          : urlParams.get("integration_id"),
        pixel: urlParams.get("pixel") || urlParams.get("pixel_id") || null,
        domain: urlParams.get("domain") || window.location.hostname,
        fbp: fbp,
        fbc: fbc,
        value: urlParams.get("value") || null,
        currency: urlParams.get("currency") || "USD",
      },
    }

    console.log("Sending lead data to both modules (leads + fb-capi):", data)

    postData("api.php", data)
      .then((response) => {
        console.log("Response from server:", response)
        
        if (response.success) {
          // Log successful submissions
          if (response.lead) {
            console.log('Lead saved to database:', response.lead)
          }
          if (response.capi) {
            console.log('Facebook CAPI Lead event sent:', response.capi)
          }
          if (response.errors) {
            console.warn('Some modules failed:', response.errors)
          }
          
    //      window.location.replace(response.redirect || "success/")
        } else {
          console.error("Error submitting lead:", response.error || response.errors)
  //        window.location.replace("success/")
        }
      })
      .catch((error) => {
        console.error("[v0] Fetch error:", error)
//        window.location.replace("success/")
      })
  }
})
